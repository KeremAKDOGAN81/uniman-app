export type ThemeName = 'light' | 'dark';

/** `system`: telefonla aynı. */
export type ThemeChoice = 'system' | ThemeName;

export const isThemeChoice = (value: unknown): value is ThemeChoice =>
  value === 'system' || value === 'light' || value === 'dark';

export const LETTER_GRADES = ['AA', 'BA', 'BB', 'CB', 'CC', 'DC', 'DD', 'FD', 'FF'] as const;
export type LetterGrade = (typeof LETTER_GRADES)[number];

export const WEEKDAYS = [
  'Pazartesi',
  'Salı',
  'Çarşamba',
  'Perşembe',
  'Cuma',
  'Cumartesi',
  'Pazar',
] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export type Term = {
  id: number;
  name: string;
  /** Yıl * 10 + mevsim; büyük olan daha yeni. */
  position: number;
  /** YYYY-MM-DD */
  startsOn: string | null;
  endsOn: string | null;
};

/** Kullanıcının eklediği tatil; ilk ve son günü de tatildir. */
export type Holiday = {
  id: number;
  name: string;
  /** YYYY-MM-DD */
  startsOn: string;
  endsOn: string;
};

export type Course = {
  id: number;
  termId: number;
  name: string;
  /** AKTS; boşsa henüz girilmedi. */
  credits: number | null;
  /** Boşsa notu girilmedi. */
  letter: LetterGrade | null;
  score100: number | null;
  /** Boşsa devamsızlık takip edilmiyor. */
  absenceLimit: number | null;
  /** Tekrarı olduğu eski ders. */
  repeatsId: number | null;
};

/** Kaydın dersi: numarası ya da kayıtla birlikte etkin dönemde açılacak dersin adı. */
export type CourseRef = number | string;

/** Dersten kaç dakika önce haber verileceği; 0 ise hatırlatma yok. */
export type RemindMinutes = 0 | 10 | 15 | 30 | 60 | 120 | 180;

export type ClassSlot = {
  id: number;
  courseId: number;
  weekday: Weekday;
  startTime: string;
  endTime: string;
  room: string;
  remindMinutes: RemindMinutes;
};

/** Ekranda görünen program satırı: adı dersten gelir. */
export type ScheduleItem = ClassSlot & { title: string };

export type Absence = {
  id: number;
  courseId: number;
  /** YYYY-MM-DD; boşsa tarihsiz. */
  missedOn: string | null;
};

export type ExamExtra = { score: number; weight: number };

/** Dersin final hesabı; ders başına en çok bir tane. */
export type FinalPlan = {
  courseId: number;
  passing: number;
  midtermScore: number;
  midtermWeight: number;
  extras: ExamExtra[];
};

export type ReminderKind = 'sinav' | 'odev';

/** Sınav/ödev erken hatırlatma: 0 yok, 1 = 1 saat, 24 = 1 gün */
export type ReminderLeadHours = 0 | 1 | 24;

export type Reminder = {
  id: number;
  courseId: number | null;
  title: string;
  kind: ReminderKind;
  /** YYYY-MM-DDTHH:MM:SS; dilimi yoktur, telefonun saatiyle okunur. */
  dueAt: string;
  leadHours: ReminderLeadHours;
  done: boolean;
};

export type Note = {
  id: number;
  courseId: number | null;
  title: string;
  body: string;
  createdAt: string;
  pinned: boolean;
  imageUri: string;
};

/** Kaydedilmeden yarım kalan not; uygulama kapanırsa form bununla açılır. Yedeğe girmez. */
export type UnsavedNote = {
  /** Düzenlenen not; yeni notta null. */
  itemId: number | null;
  courseId: number | null;
  courseName: string;
  title: string;
  body: string;
  imageUri: string;
};

export type AppData = {
  terms: Term[];
  holidays: Holiday[];
  courses: Course[];
  slots: ClassSlot[];
  absences: Absence[];
  finalPlans: FinalPlan[];
  reminders: Reminder[];
  notes: Note[];
};

/** Telefona alınan yedeklerin ayarı; yedeğin kendisine girmez, telefona özgüdür. */
export type BackupPlan = {
  /** Seçilen klasörün adresi; seçilmediyse boş. */
  folder: string;
  auto: boolean;
  /** Sıradaki otomatik yedeğin ya da sorunun günü, YYYY-MM-DD. */
  next: string;
  /** Duran otomatik yedeklerin adresleri, eskiden yeniye. */
  files: string[];
  /** Şu an yazılan dosya. Uygulama yazarken kapandıysa dolu kalır, sonraki yedekte silinir. */
  writing: string;
};

export type UserProfile = {
  firstName: string;
  lastName: string;
  department: string;
  university: string;
  year: string;
};
