import { create } from 'zustand';

import { parseBackup, type BackupData } from '@/lib/backup';
import { normalizeCourseName } from '@/lib/courseName';
import {
  deleteRow,
  getActiveTermId,
  getBackupPlan,
  getIntroDone,
  getLetterScale,
  getMorningSummaryEnabled,
  getOnboardingDone,
  getThemeSetting,
  getUserProfile,
  initDb,
  insertRow,
  readData,
  replaceData,
  setActiveTermId,
  setBackupPlan as persistBackupPlan,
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
import { deleteNoteImage, keepNoteImage, saveNoteImage, sweepNoteImages } from '@/lib/noteImages';
import { dayFromNow, toDateInput } from '@/lib/dates';
import {
  cancelMorningSummaries,
  cancelReminderNotification,
  classKey,
  hasNotificationPermission,
  MORNING_SUMMARY_DAYS,
  reminderKey,
  scheduleClassReminderNotification,
  scheduledKeys,
  scheduleMorningSummaries,
  scheduleReminderNotification,
  unpackNotificationIds,
} from '@/lib/notifications';
import { isProfileComplete } from '@/lib/profile';
import { suggestTermName, termPosition } from '@/lib/terms';
import { scheduleOf } from '@/lib/termScope';
import type {
  AppData,
  BackupPlan,
  ClassSlot,
  Course,
  FinalPlan,
  Note,
  Reminder,
  RemindHours,
  Term,
  ThemeName,
  UserProfile,
} from '@/lib/types';

export type TermInput = Pick<Term, 'name' | 'startsOn' | 'endsOn'>;
export type SlotInput = Omit<ClassSlot, 'id' | 'notificationId'>;
export type ReminderInput = Pick<Reminder, 'courseId' | 'title' | 'kind' | 'leadHours'> & { dueAt: Date };
export type NoteInput = Pick<Note, 'courseId' | 'title' | 'body' | 'imageUri'>;
/** `notified`: istenen hatırlatma kuruldu; istenmediyse de true. */
type Notified = { notified: boolean };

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
  backupPlan: BackupPlan;
  hydrate: () => Promise<void>;
  /** `mayAsk` false ise izin yokken pencere açılmaz, özet kurulmadan geçilir. */
  refreshMorningSummary: (mayAsk?: boolean) => Promise<void>;
  /**
   * Uygulama arka plandan öne gelince ya da izin açılınca çağrılır: eksik bildirimleri kurar,
   * özeti günde bir kez ileri günlere uzatır.
   */
  refreshOnFocus: () => Promise<void>;
  setMorningSummaryEnabled: (enabled: boolean) => Promise<void>;
  setLetterScale: (scale: LetterScaleId) => Promise<void>;
  setBackupPlan: (patch: Partial<BackupPlan>) => Promise<void>;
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
  addScheduleItem: (input: SlotInput) => Promise<Notified>;
  updateScheduleItem: (id: number, input: SlotInput) => Promise<Notified>;
  removeScheduleItem: (id: number) => Promise<void>;
  setClassReminder: (id: number, hours: RemindHours) => Promise<Notified>;
  /** `missedOn` null ise tarihsiz yazılır. */
  addAbsence: (courseId: number, missedOn: string | null) => Promise<'ok' | 'duplicate'>;
  removeAbsence: (id: number) => Promise<void>;
  /** Dersin eski hesabının yerine geçer. */
  saveFinalPlan: (plan: FinalPlan) => Promise<void>;
  removeFinalPlan: (courseId: number) => Promise<void>;
  addReminder: (input: ReminderInput) => Promise<Notified>;
  updateReminder: (id: number, input: ReminderInput) => Promise<Notified>;
  toggleReminder: (id: number) => Promise<void>;
  removeReminder: (id: number) => Promise<void>;
  addNote: (input: NoteInput) => Promise<void>;
  updateNote: (id: number, input: NoteInput) => Promise<void>;
  removeNote: (id: number) => Promise<void>;
  toggleNotePinned: (id: number) => Promise<void>;
  /**
   * `nextPhoto` fotoğraflı notların fotoğraflarını sırayla verir, yazı olarak gelen yedekte yoktur.
   * Hata verirse telefondaki kayıtlar olduğu gibi kalır.
   */
  importBackup: (raw: string, nextPhoto?: () => Uint8Array | null) => Promise<void>;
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

/** İlk açılışta, ilk otomatik yedeği üç ay sonraya koyar. */
async function ensureBackupPlan(): Promise<BackupPlan> {
  const saved = await getBackupPlan();
  if (saved) return saved;
  const plan = { folder: '', auto: true, next: dayFromNow({ months: 3 }), files: [] };
  await persistBackupPlan(plan);
  return plan;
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
  const backupPlan = await ensureBackupPlan();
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
    backupPlan,
    theme,
    onboardingDone: onboardingDone && profileComplete,
    introDone: introDone || onboardingDone,
    profile,
    profileComplete,
    morningSummaryEnabled,
    letterScale,
  };
}

async function restoreBackup(data: BackupData, images: string[]): Promise<void> {
  await replaceData({ ...data, notes: data.notes.map((note, index) => ({ ...note, imageUri: images[index] })) });
  await setActiveTermId(data.activeTermId);
  await setSetting('theme', data.theme);
  await persistMorningSummaryEnabled(data.morningSummaryEnabled);
  await persistLetterScale(data.letterScale);
  if (data.profile && isProfileComplete(data.profile)) {
    await setUserProfile(data.profile);
    await setOnboardingDone(true);
  }
}

let hydrating: Promise<void> | null = null;
/** Sabah özetinin en son kurulduğu gün. */
let summaryDay = '';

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

  const isArchived = (courseId: number) =>
    get().courses.find((course) => course.id === courseId)?.termId !== get().activeTermId;

  /** Ders saatinin kurulması gereken bildirimi; hatırlatması istenmiyorsa ya da ders arşivdeyse null. */
  const classNotification = ({ courseId, weekday, startTime, remindHours, room }: ClassSlot) => {
    const course = get().courses.find((item) => item.id === courseId);
    if (!course || remindHours === 0 || isArchived(courseId)) return null;
    return { title: course.name, weekday, startTime, hoursBefore: remindHours, room };
  };

  /** Sınav ya da ödevin kurulması gereken bildirimi; tamamlandıysa ya da zamanı geçtiyse null. */
  const reminderNotification = ({ title, kind, leadHours, done, dueAt }: Reminder) => {
    const due = new Date(dueAt);
    return done || due.getTime() <= Date.now() ? null : { title, kind, leadHours, dueAt: due };
  };

  const rescheduleClasses = async (slots: ClassSlot[]) => {
    for (const slot of slots) {
      const wanted = classNotification(slot);
      if (!wanted && !slot.notificationId) continue;
      await cancelReminderNotification(slot.notificationId);
      let notificationId: string | null = null;
      try {
        if (wanted) notificationId = await scheduleClassReminderNotification(wanted);
      } catch (error) {
        console.warn('Ders hatırlatması kurulamadı', error);
      }
      if (notificationId !== slot.notificationId) await updateRow('slots', slot.id, { notificationId });
    }
    await reload();
  };

  const slotById = (id: number) => get().slots.find((slot) => slot.id === id);

  /** Yazılan ders saatinin bildirimini ve sabah özetini günceller. */
  const afterSlotSaved = async (id: number): Promise<Notified> => {
    await reload();
    await rescheduleClasses(get().slots.filter((slot) => slot.id === id));
    await get().refreshMorningSummary();
    const slot = slotById(id);
    return { notified: !slot || slot.remindHours === 0 || isArchived(slot.courseId) || Boolean(slot.notificationId) };
  };

  const rescheduleReminder = async (reminder: Reminder): Promise<string | null> => {
    await cancelReminderNotification(reminder.notificationId);
    const wanted = reminderNotification(reminder);
    let notificationId: string | null = null;
    try {
      if (wanted) notificationId = await scheduleReminderNotification(wanted);
    } catch (error) {
      console.warn('Hatırlatma kurulamadı', error);
    }
    if (notificationId !== reminder.notificationId) await updateRow('reminders', reminder.id, { notificationId });
    return notificationId;
  };

  const afterReminderSaved = async (id: number): Promise<Notified> => {
    await reload();
    const reminder = get().reminders.find((item) => item.id === id);
    if (!reminder) return { notified: true };
    const notificationId = await rescheduleReminder(reminder);
    await reload();
    await get().refreshMorningSummary();
    return { notified: Boolean(notificationId) || reminder.done };
  };

  /**
   * Telefondaki bildirimleri kayıtlarla eşitler. Yarıda kalan silme, değişiklik, dönem geçişi
   * ya da yedek yükleme burada tamamlanır; izin sonradan açıldıysa eksikler kurulur.
   */
  const syncNotifications = async () => {
    const onPhone = await scheduledKeys();
    const { slots, reminders } = get();
    const known = new Set([...slots, ...reminders].flatMap((row) => unpackNotificationIds(row.notificationId)));
    for (const id of onPhone.keys()) {
      if (!known.has(id)) await cancelReminderNotification(id);
    }
    // Burada izin penceresi çıkmasın; izin verilince eksikler `refreshOnFocus` ile kurulur.
    if (!(await hasNotificationPermission())) return;
    // Erken haber verilmiş olabilir; kaydın son bildirimi asıl saatindekidir.
    const isCurrent = (notificationId: string | null, key: string | null) =>
      (onPhone.get(unpackNotificationIds(notificationId).at(-1) ?? '') ?? null) === key;
    await rescheduleClasses(
      slots.filter((slot) => {
        const wanted = classNotification(slot);
        return !isCurrent(slot.notificationId, wanted && classKey(wanted));
      })
    );
    for (const reminder of reminders) {
      const wanted = reminderNotification(reminder);
      if (!isCurrent(reminder.notificationId, wanted && reminderKey(wanted))) await rescheduleReminder(reminder);
    }
    await reload();
  };

  const trySync = async () => {
    try {
      await syncNotifications();
    } catch (error) {
      console.warn('Bildirimler eşitlenemedi', error);
    }
  };

  /** Bildirimi olması gereken ama kurulamamış kayıt var mı; izin kapalıyken eklenenler böyledir. */
  const hasUnscheduled = () =>
    get().slots.some((slot) => !slot.notificationId && classNotification(slot)) ||
    get().reminders.some((reminder) => !reminder.notificationId && reminderNotification(reminder));

  const switchTerm = async (activeTermId: number) => {
    set({ ...(await readData()), activeTermId });
    await rescheduleClasses(get().slots);
    await get().refreshMorningSummary();
  };

  /** Dersi ya da dönemi siler; bağlı kayıtlar kendiliğinden, bildirim ve fotoğrafları burada silinir. */
  const removeWithCourses = async (table: 'courses' | 'terms', id: number, courseIds: number[]) => {
    const { slots, reminders, notes } = get();
    const isBound = (row: { courseId: number | null }) => row.courseId !== null && courseIds.includes(row.courseId);
    await deleteRow(table, id);
    await reload();
    for (const { notificationId } of [...slots.filter(isBound), ...reminders.filter(isBound)]) {
      await cancelReminderNotification(notificationId);
    }
    notes.filter(isBound).forEach((note) => deleteNoteImage(note.imageUri));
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
    backupPlan: { folder: '', auto: false, next: '', files: [] },

    hydrate: () => {
      // Açılışta iki kez çağrılıyor; tablo güncellemeleri aynı anda iki kez çalışmamalı.
      hydrating ??= inOrder(async () => {
        await initDb();
        await rescueNoteImages();
        set({ ...(await loadAll()), ready: true });
        sweepNoteImages(get().notes);
        await trySync();
        await get().refreshMorningSummary(false);
      }).finally(() => {
        hydrating = null;
      });
      return hydrating;
    },

    refreshMorningSummary: async (mayAsk = true) => {
      const { slots, courses, activeTermId, reminders, morningSummaryEnabled } = get();
      try {
        if (!morningSummaryEnabled) {
          await cancelMorningSummaries();
          return;
        }
        const isSet = await scheduleMorningSummaries(
          upcomingMorningSummaries(scheduleOf(slots, courses, activeTermId), reminders, MORNING_SUMMARY_DAYS),
          mayAsk
        );
        if (isSet) summaryDay = toDateInput();
      } catch (error) {
        console.warn('Sabah özeti kurulamadı', error);
      }
    },

    refreshOnFocus: () =>
      inOrder(async () => {
        const { activeTermId, morningSummaryEnabled } = get();
        // Kayıtlar okunmadıysa liste boştur; onunla kurulan özet doğru olanları silerdi.
        if (activeTermId === 0) return;
        if (hasUnscheduled()) await trySync();
        if (morningSummaryEnabled && summaryDay !== toDateInput()) await get().refreshMorningSummary(false);
      }),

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

    setBackupPlan: (patch) =>
      inOrder(async () => {
        const backupPlan = { ...get().backupPlan, ...patch };
        await persistBackupPlan(backupPlan);
        set({ backupPlan });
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
        const courses = get().courses.filter((course) => course.termId === id);
        await removeWithCourses('terms', id, courses.map((course) => course.id));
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
        if (name !== current.name) {
          await rescheduleClasses(get().slots.filter((slot) => slot.courseId === id));
          await get().refreshMorningSummary();
        }
        return 'ok';
      }),

    removeCourse: (id) => inOrder(() => removeWithCourses('courses', id, [id])),

    addScheduleItem: (input) =>
      inOrder(async () => afterSlotSaved(await insertRow('slots', { ...input, notificationId: null }))),

    updateScheduleItem: (id, input) =>
      inOrder(async () => {
        await updateRow('slots', id, input);
        return afterSlotSaved(id);
      }),

    removeScheduleItem: (id) =>
      inOrder(async () => {
        const current = slotById(id);
        await deleteRow('slots', id);
        await reload();
        await cancelReminderNotification(current?.notificationId ?? null);
        await get().refreshMorningSummary();
      }),

    setClassReminder: (id, hours) =>
      inOrder(async () => {
        await updateRow('slots', id, { remindHours: hours });
        return afterSlotSaved(id);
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

    saveFinalPlan: (plan) =>
      inOrder(async () => {
        const exists = get().finalPlans.some((item) => item.courseId === plan.courseId);
        if (exists) await updateRow('finalPlans', plan.courseId, plan);
        else await insertRow('finalPlans', plan);
        await reload();
      }),

    removeFinalPlan: (courseId) =>
      inOrder(async () => {
        await deleteRow('finalPlans', courseId);
        await reload();
      }),

    addReminder: ({ dueAt, ...input }) =>
      inOrder(async () =>
        afterReminderSaved(
          await insertRow('reminders', { ...input, dueAt: dueAt.toISOString(), done: false, notificationId: null })
        )
      ),

    updateReminder: (id, { dueAt, ...input }) =>
      inOrder(async () => {
        await updateRow('reminders', id, { ...input, dueAt: dueAt.toISOString() });
        return afterReminderSaved(id);
      }),

    toggleReminder: (id) =>
      inOrder(async () => {
        const current = get().reminders.find((item) => item.id === id);
        if (!current) return;
        await updateRow('reminders', id, { done: !current.done });
        await afterReminderSaved(id);
      }),

    removeReminder: (id) =>
      inOrder(async () => {
        const current = get().reminders.find((item) => item.id === id);
        await deleteRow('reminders', id);
        await reload();
        await cancelReminderNotification(current?.notificationId ?? null);
        await get().refreshMorningSummary();
      }),

    addNote: (input) =>
      inOrder(async () => {
        await insertRow('notes', {
          ...input,
          imageUri: keepNoteImage(input.imageUri),
          createdAt: new Date().toISOString(),
          pinned: false,
        });
        await reload();
      }),

    updateNote: (id, input) =>
      inOrder(async () => {
        const current = get().notes.find((note) => note.id === id);
        if (!current) return;
        const imageUri = keepNoteImage(input.imageUri);
        await updateRow('notes', id, { ...input, imageUri });
        await reload();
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
      inOrder(async () => {
        const data = parseBackup(raw);
        const previous = get();
        const previousImages = new Set(previous.notes.map((note) => note.imageUri));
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

        // Veri artık yerinde; buradan sonraki bir aksilik geri yüklemeyi başarısız saymamalı.
        try {
          for (const { notificationId } of [...previous.reminders, ...previous.slots]) {
            await cancelReminderNotification(notificationId);
          }
          [...previousImages].filter((uri) => !images.includes(uri)).forEach(deleteNoteImage);
          for (const reminder of get().reminders) await rescheduleReminder(reminder);
          await rescheduleClasses(get().slots);
          await get().refreshMorningSummary();
        } catch (error) {
          console.warn('Yedekteki bildirimler kurulamadı', error);
        }
      }),
  };
});
