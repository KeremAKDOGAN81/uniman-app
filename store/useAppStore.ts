import { create } from 'zustand';

import { normalizeCourseName } from '@/lib/courseName';
import {
  deleteRow,
  getActiveTermId,
  getIntroDone,
  getLetterScale,
  getMorningSummaryEnabled,
  getOnboardingDone,
  getThemeSetting,
  getUserProfile,
  initDb,
  insertRow,
  readData,
  setActiveTermId,
  setIntroDone,
  setLetterScale as persistLetterScale,
  setMorningSummaryEnabled as persistMorningSummaryEnabled,
  setOnboardingDone,
  setSetting,
  setUserProfile,
  updateRow,
  withTransaction,
} from '@/lib/database';
import type { LetterScaleId } from '@/lib/gpa';
import { upcomingMorningSummaries } from '@/lib/morningSummary';
import { keepNoteImage } from '@/lib/noteImages';
import { cancelMorningSummaries, MORNING_SUMMARY_DAYS, scheduleMorningSummaries } from '@/lib/notifications';
import { isProfileComplete } from '@/lib/profile';
import { suggestTermName, termPosition } from '@/lib/terms';
import { scheduleOf } from '@/lib/termScope';
import type { AppData, Course, Term, ThemeName, UserProfile } from '@/lib/types';

export type TermInput = Pick<Term, 'name' | 'startsOn' | 'endsOn'>;

type AppState = AppData & {
  ready: boolean;
  theme: ThemeName;
  onboardingDone: boolean;
  introDone: boolean;
  profile: UserProfile | null;
  profileComplete: boolean;
  activeTermId: number;
  morningSummaryEnabled: boolean;
  letterScale: LetterScaleId;
  hydrate: () => Promise<void>;
  refreshMorningSummary: () => Promise<void>;
  setMorningSummaryEnabled: (enabled: boolean) => Promise<void>;
  setLetterScale: (scale: LetterScaleId) => Promise<void>;
  setTheme: (theme: ThemeName) => Promise<void>;
  toggleTheme: () => Promise<void>;
  completeIntro: () => Promise<void>;
  resetIntro: () => Promise<void>;
  saveProfile: (input: UserProfile) => Promise<void>;
  completeOnboarding: () => Promise<void>;
  /** Ekler ve etkin yapar; önceki dönem arşivde kalır. */
  startTerm: (input: TermInput) => Promise<'ok' | 'duplicate'>;
  /** Arşive ekler. */
  addPastTerm: (input: TermInput) => Promise<'ok' | 'duplicate'>;
  updateTerm: (id: number, input: TermInput) => Promise<'ok' | 'duplicate'>;
  activateTerm: (id: number) => Promise<void>;
  /** Dersleri ve onlara bağlı her şeyle siler; etkin dönemde bir şey yapmaz. */
  removeTerm: (id: number) => Promise<void>;
  /** Etkin dönemde bu adda ders varsa onu, yoksa yeni açtığını döndürür. */
  ensureCourse: (name: string) => Promise<Course>;
  addCourse: (termId: number, name: string) => Promise<Course | 'duplicate'>;
  updateCourse: (id: number, patch: Partial<Omit<Course, 'id' | 'termId'>>) => Promise<'ok' | 'duplicate'>;
  /** Derse bağlı her şeyle siler. */
  removeCourse: (id: number) => Promise<void>;
};

const NO_DATA: AppData = {
  terms: [],
  courses: [],
  slots: [],
  absences: [],
  finalPlans: [],
  reminders: [],
  notes: [],
};

let queue: Promise<unknown> = Promise.resolve();

/** Yazma işleri sırayla çalışır: hızlı iki basış iki ders açmaz, veritabanı işlemleri birbirine karışmaz. */
function inOrder<T>(task: () => Promise<T>): Promise<T> {
  const result = queue.then(task);
  queue = result.catch(() => undefined);
  return result;
}

const sameName = (a: string, b: string) => normalizeCourseName(a) === normalizeCourseName(b);

/** Kayıtlı etkin dönem; yoksa ya da silinmişse en yenisi, hiç dönem yoksa bugüne göre yeni bir tane. */
async function ensureActiveTerm(): Promise<number> {
  const { terms } = await readData();
  const saved = await getActiveTermId();
  if (saved !== null && terms.some((term) => term.id === saved)) return saved;
  const name = suggestTermName(new Date());
  const id =
    terms[0]?.id ??
    (await insertRow('terms', { name, position: termPosition(name) ?? 0, startsOn: null, endsOn: null }));
  await setActiveTermId(id);
  return id;
}

/** Eski yerinde, geçici klasörde kalan not fotoğraflarını kalıcı klasöre alır. */
async function rescueNoteImages(): Promise<void> {
  const { notes } = await readData();
  for (const note of notes) {
    const imageUri = keepNoteImage(note.imageUri);
    if (imageUri && imageUri !== note.imageUri) await updateRow('notes', note.id, { imageUri });
  }
}

async function loadAll() {
  const activeTermId = await ensureActiveTerm();
  const [data, theme, onboardingDone, introDone, profile, morningSummaryEnabled, letterScale] = await Promise.all([
    readData(),
    getThemeSetting(),
    getOnboardingDone(),
    getIntroDone(),
    getUserProfile(),
    getMorningSummaryEnabled(),
    getLetterScale(),
  ]);
  const profileComplete = isProfileComplete(profile);
  return {
    ...data,
    activeTermId,
    theme,
    onboardingDone: onboardingDone && profileComplete,
    introDone: introDone || onboardingDone,
    profile,
    profileComplete,
    morningSummaryEnabled,
    letterScale,
  };
}

let hydrating: Promise<void> | null = null;

export const useAppStore = create<AppState>((set, get) => {
  const reload = async () => set(await readData());

  const hasTermNamed = (name: string, exceptId?: number) =>
    get().terms.some((term) => term.id !== exceptId && sameName(term.name, name));

  const courseNamed = (termId: number, name: string, exceptId?: number) =>
    get().courses.find((course) => course.termId === termId && course.id !== exceptId && sameName(course.name, name));

  const createCourse = async (termId: number, name: string): Promise<Course> => {
    const id = await insertRow('courses', {
      termId,
      name: name.trim(),
      credits: null,
      letter: null,
      score100: null,
      absenceLimit: null,
      repeatsId: null,
    });
    await reload();
    return get().courses.find((course) => course.id === id)!;
  };

  const switchTerm = async (activeTermId: number) => {
    set({ ...(await readData()), activeTermId });
    await get().refreshMorningSummary();
  };

  return {
    ...NO_DATA,
    ready: false,
    theme: 'light',
    onboardingDone: false,
    introDone: false,
    profile: null,
    profileComplete: false,
    activeTermId: 0,
    morningSummaryEnabled: true,
    letterScale: 'yok',

    hydrate: () => {
      // Açılışta iki kez çağrılıyor; tablo güncellemeleri aynı anda iki kez çalışmamalı.
      hydrating ??= inOrder(async () => {
        await initDb();
        await rescueNoteImages();
        set({ ...(await loadAll()), ready: true });
        await get().refreshMorningSummary();
      }).finally(() => {
        hydrating = null;
      });
      return hydrating;
    },

    refreshMorningSummary: async () => {
      const { slots, courses, activeTermId, reminders, morningSummaryEnabled } = get();
      try {
        if (!morningSummaryEnabled) {
          await cancelMorningSummaries();
          return;
        }
        await scheduleMorningSummaries(
          upcomingMorningSummaries(scheduleOf(slots, courses, activeTermId), reminders, MORNING_SUMMARY_DAYS)
        );
      } catch (error) {
        console.warn('Sabah özeti kurulamadı', error);
      }
    },

    setMorningSummaryEnabled: (enabled) =>
      inOrder(async () => {
        await persistMorningSummaryEnabled(enabled);
        set({ morningSummaryEnabled: enabled });
        await get().refreshMorningSummary();
      }),

    setLetterScale: (scale) =>
      inOrder(async () => {
        await persistLetterScale(scale);
        set({ letterScale: scale });
      }),

    setTheme: (theme) =>
      inOrder(async () => {
        await setSetting('theme', theme);
        set({ theme });
      }),

    toggleTheme: () => get().setTheme(get().theme === 'light' ? 'dark' : 'light'),

    completeIntro: () =>
      inOrder(async () => {
        await setIntroDone(true);
        set({ introDone: true });
      }),

    resetIntro: () =>
      inOrder(async () => {
        await setIntroDone(false);
        set({ introDone: false });
      }),

    saveProfile: (input) =>
      inOrder(async () => {
        const profile: UserProfile = {
          firstName: input.firstName.trim(),
          lastName: input.lastName.trim(),
          department: input.department.trim(),
          university: input.university.trim(),
          year: input.year.trim(),
        };
        await setUserProfile(profile);
        await setOnboardingDone(true);
        set({ profile, profileComplete: isProfileComplete(profile), onboardingDone: true });
      }),

    completeOnboarding: () =>
      inOrder(async () => {
        await setOnboardingDone(true);
        set({ onboardingDone: true });
      }),

    startTerm: (input) =>
      inOrder(async () => {
        const name = input.name.trim();
        if (hasTermNamed(name)) return 'duplicate';
        const newest = Math.max(0, ...get().terms.map((term) => term.position));
        let id = 0;
        await withTransaction(async () => {
          id = await insertRow('terms', { ...input, name, position: termPosition(name) ?? newest + 1 });
          await setActiveTermId(id);
        });
        await switchTerm(id);
        return 'ok';
      }),

    addPastTerm: (input) =>
      inOrder(async () => {
        const name = input.name.trim();
        if (hasTermNamed(name)) return 'duplicate';
        await insertRow('terms', { ...input, name, position: termPosition(name) ?? 0 });
        await reload();
        return 'ok';
      }),

    updateTerm: (id, input) =>
      inOrder(async () => {
        const name = input.name.trim();
        if (hasTermNamed(name, id)) return 'duplicate';
        const position = termPosition(name);
        await updateRow('terms', id, { ...input, name, ...(position === null ? {} : { position }) });
        await reload();
        return 'ok';
      }),

    activateTerm: (id) =>
      inOrder(async () => {
        if (id === get().activeTermId || !get().terms.some((term) => term.id === id)) return;
        await setActiveTermId(id);
        await switchTerm(id);
      }),

    removeTerm: (id) =>
      inOrder(async () => {
        if (id === get().activeTermId) return;
        await deleteRow('terms', id);
        await reload();
      }),

    ensureCourse: (name) =>
      inOrder(async () => {
        const { activeTermId } = get();
        return courseNamed(activeTermId, name) ?? createCourse(activeTermId, name);
      }),

    addCourse: (termId, name) =>
      inOrder(async () => (courseNamed(termId, name) ? 'duplicate' : createCourse(termId, name))),

    updateCourse: (id, patch) =>
      inOrder(async () => {
        const current = get().courses.find((course) => course.id === id);
        if (!current) return 'ok';
        const name = (patch.name ?? current.name).trim();
        if (courseNamed(current.termId, name, id)) return 'duplicate';
        await updateRow('courses', id, { ...patch, name });
        await reload();
        return 'ok';
      }),

    removeCourse: (id) =>
      inOrder(async () => {
        await deleteRow('courses', id);
        await reload();
      }),
  };
});
