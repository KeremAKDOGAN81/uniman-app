import { create } from 'zustand';

import { ask, tellNotSaved } from '@/lib/ask';
import { parseBackup, type BackupData } from '@/lib/backup';
import { DEFAULT_CALC, type CalcSettings } from '@/lib/calcSettings';
import { calendarOf } from '@/lib/calendar';
import { normalizeCourseName } from '@/lib/courseName';
import {
  deleteRow,
  getActiveTermId,
  getBackupPlan,
  getCalc,
  getExactTimeAsked,
  getIntroDone,
  getLetterScale,
  getMorningSummaryEnabled,
  getOnboardingDone,
  getThemeSetting,
  getUnsavedNotes,
  getUserProfile,
  initDb,
  insertRow,
  readData,
  replaceData,
  setActiveTermId,
  setBackupPlan as persistBackupPlan,
  setCalc as persistCalc,
  setExactTimeAsked,
  setIntroDone,
  setLetterScale as persistLetterScale,
  setMorningSummaryEnabled as persistMorningSummaryEnabled,
  setOnboardingDone,
  setSetting,
  setUnsavedNotes,
  setUserProfile,
  updateRow,
  withTransaction,
} from '@/lib/database';
import type { LetterScaleId } from '@/lib/gpa';
import { deleteNoteImage, imageExists, keepNoteImage, saveNoteImage, sweepNoteImages } from '@/lib/noteImages';
import { dayFromNow, toLocalDateTime } from '@/lib/dates';
import { planNotifications, type ChannelId } from '@/lib/notificationPlan';
import { relinkRepeats } from '@/lib/overallGpa';
import { hasExactTime, mutedChannels, syncNotifications, type SyncResult } from '@/lib/notifications';
import { isProfileComplete } from '@/lib/profile';
import { createQueue } from '@/lib/taskQueue';
import { sweepTemporaryFiles } from '@/lib/temporaryFiles';
import { suggestTermName, termPosition } from '@/lib/terms';
import { scheduleOf } from '@/lib/termScope';
import type {
  AppData,
  BackupPlan,
  ClassSlot,
  Course,
  CourseRef,
  FinalPlan,
  Holiday,
  Note,
  Reminder,
  RemindMinutes,
  Term,
  ThemeChoice,
  UnsavedNote,
  UserProfile,
} from '@/lib/types';

export type TermInput = Pick<Term, 'name' | 'startsOn' | 'endsOn'>;
type CourseDetails = Partial<Omit<Course, 'id' | 'termId' | 'name'>>;
export type SlotInput = Omit<ClassSlot, 'id' | 'courseId'>;
export type ReminderInput = Pick<Reminder, 'title' | 'kind' | 'leadHours'> & { courseId: CourseRef | null; dueAt: Date };
export type HolidayInput = Omit<Holiday, 'id'>;
export type NoteInput = Pick<Note, 'title' | 'body' | 'imageUri'> & { courseId: CourseRef | null };
export type FinalInput = Omit<FinalPlan, 'courseId'> & { courseId: CourseRef };
/**
 * Kayıttan sonra bildirimlerin durumu; kayıt hatırlatma istemiyorsa hep `ok`.
 * Kanal adıysa bildirim kuruldu ama kullanıcı o türü telefondan kapattığı için görünmeyecek.
 */
export type SavedNotifications = SyncResult | ChannelId;
type Saved = { notifications: SavedNotifications };

type AppState = AppData & {
  ready: boolean;
  /** Açılışta kayıtlar okunamadı; `hydrate` yeniden çağrılınca bir daha denenir. */
  unreadable: boolean;
  theme: ThemeChoice;
  onboardingDone: boolean;
  introDone: boolean;
  profile: UserProfile | null;
  profileComplete: boolean;
  activeTermId: number;
  morningSummaryEnabled: boolean;
  /** Telefon bildirimleri tam saatinde göstermeye izin veriyor. */
  exactTime: boolean;
  /** Kullanıcının telefonun bildirim ayarından kapattığı türler. */
  mutedChannels: ChannelId[];
  letterScale: LetterScaleId;
  calc: CalcSettings;
  backupPlan: BackupPlan;
  /** Kaydedilmeden kalan notlar; yeni notun ve düzenlenen her notun yeri ayrıdır. */
  unsavedNotes: UnsavedNote[];
  hydrate: () => Promise<void>;
  /** Uygulama arka plandan öne gelince ya da izin açılınca çağrılır: eksik bildirimleri kurar, listeyi ileri günlere uzatır. */
  refreshOnFocus: () => Promise<void>;
  setMorningSummaryEnabled: (enabled: boolean) => Promise<void>;
  /** Tam saat izni şimdi sorulmalı mı; izin yoksa ve daha önce sorulmadıysa bir kez `true`. */
  claimExactTimeQuestion: (short: boolean) => Promise<boolean>;
  setLetterScale: (scale: LetterScaleId) => Promise<void>;
  setCalc: (patch: Partial<CalcSettings>) => Promise<void>;
  setBackupPlan: (patch: Partial<BackupPlan>) => Promise<void>;
  /** Not formu yazılırken çağırır; vazgeçilince `dropUnsavedNote` ile siler. Kaydedilen notunki notla birlikte silinir. */
  keepUnsavedNote: (note: UnsavedNote) => Promise<void>;
  dropUnsavedNote: (itemId: number | null) => Promise<void>;
  setTheme: (theme: ThemeChoice) => Promise<void>;
  completeIntro: () => Promise<void>;
  resetIntro: () => Promise<void>;
  saveProfile: (input: UserProfile) => Promise<void>;
  completeOnboarding: () => Promise<void>;
  /** Ekler ve etkin yapar; önceki dönem arşivde kalır. */
  startTerm: (input: TermInput) => Promise<'ok' | 'duplicate'>;
  /** Arşive ekler. `yearless`: arşivde yılı yazmayan bir dönem daha var, ikisinin sırası bilinemez. */
  addPastTerm: (input: TermInput) => Promise<'ok' | 'duplicate' | 'yearless'>;
  updateTerm: (id: number, input: TermInput) => Promise<'ok' | 'duplicate'>;
  /** `dates` verilirse dönemin tarihleri de onunla birlikte değişir. */
  activateTerm: (id: number, dates?: Pick<Term, 'startsOn' | 'endsOn'>) => Promise<void>;
  /** Dersleri ve onlara bağlı her şeyle siler; etkin dönemde bir şey yapmaz. */
  removeTerm: (id: number) => Promise<void>;
  addHoliday: (input: HolidayInput) => Promise<void>;
  updateHoliday: (id: number, input: HolidayInput) => Promise<void>;
  removeHoliday: (id: number) => Promise<void>;
  /** Dersi AKTS'si ve notuyla tek seferde yazar. */
  addCourse: (termId: number, name: string, details?: CourseDetails) => Promise<Course | 'duplicate'>;
  updateCourse: (id: number, patch: Partial<Omit<Course, 'id' | 'termId'>>) => Promise<'ok' | 'duplicate'>;
  /** Derslerin harfini birlikte değiştirir; 100'lük notları kalır. */
  setLetters: (letters: Pick<Course, 'id' | 'letter'>[]) => Promise<void>;
  /** Derse bağlı her şeyle siler. */
  removeCourse: (id: number) => Promise<void>;
  /** Devamsızlık hakkını yazar; okulun kuralı da sonraki derste yeniden yazılmasın diye saklanır. */
  trackCourse: (course: CourseRef, absenceLimit: number, rule: Partial<Pick<CalcSettings, 'weeks' | 'attendance'>>) => Promise<void>;
  /** Bir dersin bir ya da birkaç günü; hepsi birlikte yazılır. */
  addScheduleItems: (course: CourseRef, inputs: SlotInput[]) => Promise<Saved>;
  updateScheduleItem: (id: number, course: CourseRef, input: SlotInput) => Promise<Saved>;
  removeScheduleItem: (id: number) => Promise<void>;
  setClassReminder: (id: number, minutes: RemindMinutes) => Promise<Saved>;
  /** `missedOn` null ise tarihsiz yazılır. */
  addAbsence: (courseId: number, missedOn: string | null) => Promise<'ok' | 'duplicate'>;
  removeAbsence: (id: number) => Promise<void>;
  /** Dersin eski hesabının yerine geçer. Dersin numarasını döndürür. */
  saveFinalPlan: (plan: FinalInput) => Promise<number>;
  removeFinalPlan: (courseId: number) => Promise<void>;
  addReminder: (input: ReminderInput) => Promise<Saved>;
  /** Zamanı ileri bir güne ya da saate alınan yapılmış iş yeniden açılır. */
  updateReminder: (id: number, input: ReminderInput) => Promise<Saved>;
  toggleReminder: (id: number) => Promise<void>;
  removeReminder: (id: number) => Promise<void>;
  addNote: (input: NoteInput) => Promise<void>;
  updateNote: (id: number, input: NoteInput) => Promise<void>;
  removeNote: (id: number) => Promise<void>;
  toggleNotePinned: (id: number) => Promise<void>;
  /**
   * `nextPhoto` fotoğraflı notların fotoğraflarını sırayla verir, yazı olarak gelen yedekte yoktur.
   * Hata verirse telefondaki kayıtlar olduğu gibi kalır. Ekranlar `lib/backupFile` üzerinden çağırır.
   */
  importBackup: (raw: string, nextPhoto?: () => Uint8Array | null) => Promise<void>;
};

const NO_DATA: AppData = {
  terms: [],
  holidays: [],
  courses: [],
  slots: [],
  absences: [],
  finalPlans: [],
  reminders: [],
  notes: [],
};

/** Yazma işleri sırayla çalışır: hızlı iki basış iki ders açmaz, veritabanı işlemleri birbirine karışmaz. */
const queue = createQueue();

/** Seçilen fotoğrafın geçici dosyasını telefon kaydetmeden önce silmiş. */
class PhotoGoneError extends Error {}

/** Kullanıcının bir değişikliği. Yazılamazsa burada söylenir; hata, form açık kalsın diye yukarı da gider. */
const inOrder = <T>(task: () => Promise<T>): Promise<T> =>
  queue(async () => {
    try {
      return await task();
    } catch (error) {
      console.warn('Değişiklik kaydedilemedi', error);
      if (error instanceof PhotoGoneError) ask('Fotoğraf bulunamadı', 'Fotoğrafı yeniden seç.');
      else tellNotSaved();
      throw error;
    }
  });

/** Notun kalıcı klasördeki fotoğrafı. `saved` nottaki eski fotoğraftır; yalnızca o kayıpsa boş döner. */
function photoToSave(imageUri: string, saved = ''): string {
  const kept = keepNoteImage(imageUri);
  if (imageUri && !kept && imageUri !== saved) throw new PhotoGoneError();
  return kept;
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

/** İlk açılışta, ilk otomatik yedeği üç ay sonraya koyar. */
async function ensureBackupPlan(): Promise<BackupPlan> {
  const saved = await getBackupPlan();
  if (saved) return saved;
  const plan = { folder: '', auto: true, next: dayFromNow({ months: 3 }), files: [], writing: '' };
  await persistBackupPlan(plan);
  return plan;
}

/** Eski yerinde, geçici klasörde kalan not fotoğraflarını kalıcı klasöre alır. Alamazsa sonraki açılışta yeniden denenir. */
async function rescueNoteImages(): Promise<void> {
  try {
    const { notes } = await readData();
    for (const note of notes) {
      const imageUri = keepNoteImage(note.imageUri);
      if (imageUri && imageUri !== note.imageUri) await updateRow('notes', note.id, { imageUri });
    }
  } catch (error) {
    console.warn('Not fotoğrafları kurtarılamadı', error);
  }
}

/** Notu silinmiş düzenleme bırakılır; dersi silinmiş, seçilen fotoğrafı da telefondan gitmiş olabilir. */
function checkUnsaved(unsaved: UnsavedNote[], { notes, courses }: AppData): UnsavedNote[] {
  return unsaved
    .filter(({ itemId }) => itemId === null || notes.some((note) => note.id === itemId))
    .map((note) => {
      const courseGone = note.courseId !== null && !courses.some((course) => course.id === note.courseId);
      const saved = notes.find(({ id }) => id === note.itemId);
      return {
        ...note,
        ...(courseGone ? { courseId: null, courseName: '' } : {}),
        // Yeni seçilen gitmişse nottaki fotoğraf kalır; kullanıcının kaldırdığı geri gelmez.
        imageUri: imageExists(note.imageUri) ? note.imageUri : note.imageUri && (saved?.imageUri ?? ''),
      };
    });
}

async function loadAll() {
  const activeTermId = await ensureActiveTerm();
  const backupPlan = await ensureBackupPlan();
  const [data, theme, onboardingDone, introDone, profile, morningSummaryEnabled, letterScale, calc, unsavedNotes] = await Promise.all([
    readData(),
    getThemeSetting(),
    getOnboardingDone(),
    getIntroDone(),
    getUserProfile(),
    getMorningSummaryEnabled(),
    getLetterScale(),
    getCalc(),
    getUnsavedNotes(),
  ]);
  const profileComplete = isProfileComplete(profile);
  return {
    ...data,
    activeTermId,
    backupPlan,
    theme,
    onboardingDone: onboardingDone && profileComplete,
    introDone: introDone || onboardingDone,
    profile,
    profileComplete,
    morningSummaryEnabled,
    letterScale,
    calc,
    unsavedNotes: checkUnsaved(unsavedNotes, data),
  };
}

async function restoreBackup(data: BackupData, images: string[]): Promise<void> {
  await replaceData({ ...data, notes: data.notes.map((note, index) => ({ ...note, imageUri: images[index] })) });
  await setActiveTermId(data.activeTermId);
  await setSetting('theme', data.theme);
  await persistMorningSummaryEnabled(data.morningSummaryEnabled);
  await persistLetterScale(data.letterScale);
  await persistCalc(data.calc);
  await setUnsavedNotes([]);
  if (data.profile && isProfileComplete(data.profile)) {
    await setUserProfile(data.profile);
    await setOnboardingDone(true);
  }
}

let hydrating: Promise<void> | null = null;

export const useAppStore = create<AppState>((set, get) => {
  const reload = async () => set(await readData());

  const hasTermNamed = (name: string, exceptId?: number) =>
    get().terms.some((term) => term.id !== exceptId && sameName(term.name, name));

  const courseNamed = (termId: number, name: string, exceptId?: number) =>
    get().courses.find((course) => course.termId === termId && course.id !== exceptId && sameName(course.name, name));

  const insertCourse = (termId: number, name: string, details?: CourseDetails): Promise<number> =>
    insertRow('courses', {
      termId,
      name: name.trim(),
      credits: null,
      letter: null,
      score100: null,
      absenceLimit: null,
      repeatsId: null,
      ...details,
    });

  /**
   * Kaydı, dersinin numarasını alan `write` ile yazar. Adıyla gelen ders etkin dönemde yoksa aynı işlemde açılır;
   * biri yazılamazsa ikisi de kalmaz.
   */
  const withCourse = async <Ref extends CourseRef | null, Result>(
    course: Ref,
    write: (courseId: number | Extract<Ref, null>) => Promise<Result>
  ): Promise<Result> => {
    const { activeTermId } = get();
    let result!: Result;
    await withTransaction(async () => {
      const courseId =
        typeof course === 'string'
          ? (courseNamed(activeTermId, course)?.id ?? (await insertCourse(activeTermId, course)))
          : course;
      result = await write(courseId as number | Extract<Ref, null>);
    });
    return result;
  };

  const isArchived = (courseId: number) =>
    get().courses.find((course) => course.id === courseId)?.termId !== get().activeTermId;

  /**
   * Telefondaki bildirimleri kayıtlara göre yeniler; yarıda kalmış bir değişiklik de burada tamamlanır.
   * `mayAsk` ise ve izin yoksa telefonun izin penceresi çıkar.
   */
  const refreshNotifications = async ({ mayAsk, renew = false }: { mayAsk: boolean; renew?: boolean }): Promise<SyncResult> => {
    const { slots, courses, terms, holidays, activeTermId, reminders, morningSummaryEnabled } = get();
    try {
      const [exact, muted] = await Promise.all([hasExactTime(), mutedChannels()]);
      set({ exactTime: exact, mutedChannels: muted });
      const plan = planNotifications({
        schedule: scheduleOf(slots, courses, activeTermId),
        calendar: calendarOf(terms, activeTermId, holidays),
        reminders,
        morningSummary: morningSummaryEnabled,
      });
      return await syncNotifications(plan, { exact, mayAsk, renew });
    } catch (error) {
      console.warn('Bildirimler kurulamadı', error);
      return 'failed';
    }
  };

  const orMuted = (result: SyncResult, channel: ChannelId): SavedNotifications =>
    result === 'ok' && get().mutedChannels.includes(channel) ? channel : result;

  const slotById = (id: number) => get().slots.find((slot) => slot.id === id);

  const afterSlotsSaved = async (ids: number[]): Promise<Saved> => {
    await reload();
    const notifications = await refreshNotifications({ mayAsk: true });
    const isExpected = (slot?: ClassSlot) => slot && slot.remindMinutes > 0 && !isArchived(slot.courseId);
    return { notifications: ids.some((id) => isExpected(slotById(id))) ? orMuted(notifications, 'uniman-ders') : 'ok' };
  };

  const afterReminderSaved = async (id: number): Promise<Saved> => {
    await reload();
    const notifications = await refreshNotifications({ mayAsk: true });
    const reminder = get().reminders.find((item) => item.id === id);
    return { notifications: !reminder || reminder.done ? 'ok' : orMuted(notifications, 'uniman-is') };
  };

  const afterHolidaysChanged = async () => {
    await reload();
    await refreshNotifications({ mayAsk: false });
  };

  const saveUnsaved = async (unsavedNotes: UnsavedNote[]) => {
    await setUnsavedNotes(unsavedNotes);
    set({ unsavedNotes });
  };

  const unsavedExcept = (id: number | null) => get().unsavedNotes.filter(({ itemId }) => itemId !== id);

  /** Notu yazar, yarım kalanını aynı işlemde siler; biri yazılamazsa ikisi de olduğu gibi kalır. */
  const writeNote = async (
    itemId: number | null,
    course: CourseRef | null,
    write: (courseId: number | null) => Promise<unknown>
  ) => {
    const unsavedNotes = unsavedExcept(itemId);
    await withCourse(course, async (courseId) => {
      await write(courseId);
      await setUnsavedNotes(unsavedNotes);
    });
    set({ unsavedNotes });
    await reload();
  };

  const switchTerm = async (activeTermId: number) => {
    set({ ...(await readData()), activeTermId });
    await refreshNotifications({ mayAsk: true });
  };

  /** Dersi ya da dönemi siler; bağlı kayıtlar kendiliğinden, fotoğrafları burada silinir. */
  const removeWithCourses = async (table: 'courses' | 'terms', id: number, courseIds: number[]) => {
    const { notes, courses, terms } = get();
    await withTransaction(async () => {
      for (const { id: courseId, repeatsId } of relinkRepeats(courses, terms, courseIds)) {
        await updateRow('courses', courseId, { repeatsId });
      }
      await deleteRow(table, id);
    });
    await reload();
    notes
      .filter(({ courseId }) => courseId !== null && courseIds.includes(courseId))
      .forEach((note) => deleteNoteImage(note.imageUri));
    await refreshNotifications({ mayAsk: false });
  };

  return {
    ...NO_DATA,
    ready: false,
    unreadable: false,
    theme: 'system',
    onboardingDone: false,
    introDone: false,
    profile: null,
    profileComplete: false,
    activeTermId: 0,
    morningSummaryEnabled: true,
    exactTime: true,
    mutedChannels: [],
    letterScale: 'yok',
    calc: DEFAULT_CALC,
    backupPlan: { folder: '', auto: false, next: '', files: [], writing: '' },
    unsavedNotes: [],

    hydrate: () => {
      // Üst üste iki kez çağrılabilir; tablo güncellemeleri aynı anda iki kez çalışmamalı.
      hydrating ??= queue(async () => {
        try {
          await initDb();
          await rescueNoteImages();
          set({ ...(await loadAll()), ready: true, unreadable: false });
        } catch (error) {
          console.error('Kayıtlar okunamadı', error);
          set({ unreadable: true });
          return;
        }
        sweepNoteImages(get().notes);
        sweepTemporaryFiles([...get().notes, ...get().unsavedNotes].map((note) => note.imageUri));
        await refreshNotifications({ mayAsk: false, renew: true });
      }).finally(() => {
        hydrating = null;
      });
      return hydrating;
    },

    refreshOnFocus: () =>
      queue(async () => {
        // Kayıtlar okunmadıysa liste boştur; ona eşitlemek kurulu bildirimleri silerdi.
        if (get().activeTermId === 0) return;
        await refreshNotifications({ mayAsk: false });
      }),

    setMorningSummaryEnabled: (enabled) =>
      inOrder(async () => {
        await persistMorningSummaryEnabled(enabled);
        set({ morningSummaryEnabled: enabled });
        await refreshNotifications({ mayAsk: enabled });
      }),

    claimExactTimeQuestion: (short) =>
      queue(async () => {
        if (get().exactTime || (await getExactTimeAsked(short))) return false;
        await setExactTimeAsked(short);
        return true;
      }),

    setLetterScale: (scale) =>
      inOrder(async () => {
        await persistLetterScale(scale);
        set({ letterScale: scale });
      }),

    setCalc: (patch) =>
      inOrder(async () => {
        const calc = { ...get().calc, ...patch };
        await persistCalc(calc);
        set({ calc });
      }),

    setBackupPlan: (patch) =>
      queue(async () => {
        const backupPlan = { ...get().backupPlan, ...patch };
        await persistBackupPlan(backupPlan);
        set({ backupPlan });
      }),

    keepUnsavedNote: (note) => queue(() => saveUnsaved([...unsavedExcept(note.itemId), note])),

    dropUnsavedNote: (id) => queue(() => saveUnsaved(unsavedExcept(id))),

    setTheme: (theme) =>
      inOrder(async () => {
        await setSetting('theme', theme);
        set({ theme });
      }),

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
        const position = termPosition(name) ?? 0;
        if (position === 0 && get().terms.some((term) => term.position === 0)) return 'yearless';
        await insertRow('terms', { ...input, name, position });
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
        await refreshNotifications({ mayAsk: false });
        return 'ok';
      }),

    activateTerm: (id, dates) =>
      inOrder(async () => {
        if (id === get().activeTermId || !get().terms.some((term) => term.id === id)) return;
        await withTransaction(async () => {
          if (dates) await updateRow('terms', id, dates);
          await setActiveTermId(id);
        });
        await switchTerm(id);
      }),

    removeTerm: (id) =>
      inOrder(async () => {
        if (id === get().activeTermId) return;
        const courses = get().courses.filter((course) => course.termId === id);
        await removeWithCourses('terms', id, courses.map((course) => course.id));
      }),

    addHoliday: (input) =>
      inOrder(async () => {
        await insertRow('holidays', input);
        await afterHolidaysChanged();
      }),

    updateHoliday: (id, input) =>
      inOrder(async () => {
        await updateRow('holidays', id, input);
        await afterHolidaysChanged();
      }),

    removeHoliday: (id) =>
      inOrder(async () => {
        await deleteRow('holidays', id);
        await afterHolidaysChanged();
      }),

    addCourse: (termId, name, details) =>
      inOrder(async () => {
        if (courseNamed(termId, name)) return 'duplicate';
        const id = await insertCourse(termId, name, details);
        await reload();
        return get().courses.find((course) => course.id === id)!;
      }),

    updateCourse: (id, patch) =>
      inOrder(async () => {
        const current = get().courses.find((course) => course.id === id);
        if (!current) return 'ok';
        const name = (patch.name ?? current.name).trim();
        if (courseNamed(current.termId, name, id)) return 'duplicate';
        await updateRow('courses', id, { ...patch, name });
        await reload();
        if (name !== current.name) await refreshNotifications({ mayAsk: false });
        return 'ok';
      }),

    setLetters: (letters) =>
      inOrder(async () => {
        await withTransaction(async () => {
          for (const { id, letter } of letters) await updateRow('courses', id, { letter });
        });
        await reload();
      }),

    removeCourse: (id) => inOrder(() => removeWithCourses('courses', id, [id])),

    trackCourse: (course, absenceLimit, rule) =>
      inOrder(async () => {
        const calc = { ...get().calc, ...rule };
        await withCourse(course, async (courseId) => {
          await updateRow('courses', courseId, { absenceLimit });
          await persistCalc(calc);
        });
        set({ calc });
        await reload();
      }),

    addScheduleItems: (course, inputs) =>
      inOrder(async () => {
        const ids: number[] = [];
        await withCourse(course, async (courseId) => {
          for (const input of inputs) ids.push(await insertRow('slots', { ...input, courseId }));
        });
        return afterSlotsSaved(ids);
      }),

    updateScheduleItem: (id, course, input) =>
      inOrder(async () => {
        await withCourse(course, (courseId) => updateRow('slots', id, { ...input, courseId }));
        return afterSlotsSaved([id]);
      }),

    removeScheduleItem: (id) =>
      inOrder(async () => {
        await deleteRow('slots', id);
        await reload();
        await refreshNotifications({ mayAsk: false });
      }),

    setClassReminder: (id, minutes) =>
      inOrder(async () => {
        await updateRow('slots', id, { remindMinutes: minutes });
        return afterSlotsSaved([id]);
      }),

    addAbsence: (courseId, missedOn) =>
      inOrder(async () => {
        const isSame = missedOn !== null && get().absences.some((item) => item.courseId === courseId && item.missedOn === missedOn);
        if (isSame) return 'duplicate';
        await insertRow('absences', { courseId, missedOn });
        await reload();
        return 'ok';
      }),

    removeAbsence: (id) =>
      inOrder(async () => {
        await deleteRow('absences', id);
        await reload();
      }),

    saveFinalPlan: ({ courseId: course, ...plan }) =>
      inOrder(async () => {
        const saved = await withCourse(course, async (courseId) => {
          const exists = get().finalPlans.some((item) => item.courseId === courseId);
          if (exists) await updateRow('finalPlans', courseId, plan);
          else await insertRow('finalPlans', { courseId, ...plan });
          return courseId;
        });
        await reload();
        return saved;
      }),

    removeFinalPlan: (courseId) =>
      inOrder(async () => {
        await deleteRow('finalPlans', courseId);
        await reload();
      }),

    addReminder: ({ courseId: course, dueAt, ...input }) =>
      inOrder(async () => {
        const id = await withCourse(course, (courseId) =>
          insertRow('reminders', { ...input, courseId, dueAt: toLocalDateTime(dueAt), done: false })
        );
        return afterReminderSaved(id);
      }),

    updateReminder: (id, { courseId: course, dueAt, ...input }) =>
      inOrder(async () => {
        const saved = get().reminders.find((item) => item.id === id);
        const next = toLocalDateTime(dueAt);
        // Yapılmış iş ileri bir zamana alındıysa yeniden yapılacak demektir. Form saniyeyi saklamaz, ona bakılmaz.
        const moved = saved?.dueAt.slice(0, 16) !== next.slice(0, 16) && dueAt.getTime() > Date.now();
        await withCourse(course, (courseId) =>
          updateRow('reminders', id, { ...input, courseId, dueAt: next, ...(moved ? { done: false } : {}) })
        );
        return afterReminderSaved(id);
      }),

    toggleReminder: (id) =>
      inOrder(async () => {
        const current = get().reminders.find((item) => item.id === id);
        if (!current) return;
        await updateRow('reminders', id, { done: !current.done });
        await reload();
        await refreshNotifications({ mayAsk: false });
      }),

    removeReminder: (id) =>
      inOrder(async () => {
        await deleteRow('reminders', id);
        await reload();
        await refreshNotifications({ mayAsk: false });
      }),

    addNote: ({ courseId: course, ...input }) =>
      inOrder(async () => {
        const imageUri = photoToSave(input.imageUri);
        await writeNote(null, course, (courseId) =>
          insertRow('notes', { ...input, courseId, imageUri, createdAt: new Date().toISOString(), pinned: false })
        );
      }),

    updateNote: (id, { courseId: course, ...input }) =>
      inOrder(async () => {
        const current = get().notes.find((note) => note.id === id);
        if (!current) return;
        const imageUri = photoToSave(input.imageUri, current.imageUri);
        await writeNote(id, course, (courseId) => updateRow('notes', id, { ...input, courseId, imageUri }));
        if (imageUri !== current.imageUri) deleteNoteImage(current.imageUri);
      }),

    removeNote: (id) =>
      inOrder(async () => {
        const current = get().notes.find((note) => note.id === id);
        await deleteRow('notes', id);
        await reload();
        if (current) deleteNoteImage(current.imageUri);
      }),

    toggleNotePinned: (id) =>
      inOrder(async () => {
        const current = get().notes.find((note) => note.id === id);
        if (!current) return;
        await updateRow('notes', id, { pinned: !current.pinned });
        await reload();
      }),

    importBackup: (raw, nextPhoto) =>
      queue(async () => {
        const data = parseBackup(raw);
        const previousImages = new Set(get().notes.map((note) => note.imageUri));
        const images: string[] = [];

        try {
          for (const { photo: extension } of data.notes) {
            const photo = extension && nextPhoto ? nextPhoto() : null;
            images.push(photo && extension ? saveNoteImage(photo, extension) : '');
          }
          await withTransaction(() => restoreBackup(data, images));
        } catch (error) {
          images.filter((uri) => !previousImages.has(uri)).forEach(deleteNoteImage);
          throw error;
        }

        set({ ...(await loadAll()), ready: true });

        // Veri artık yerinde; buradan sonraki bir aksilik geri yüklemeyi başarısız saymaz.
        [...previousImages].filter((uri) => !images.includes(uri)).forEach(deleteNoteImage);
        await refreshNotifications({ mayAsk: true });
      }),
  };
});
