import { readCalc, type CalcSettings } from '@/lib/calcSettings';
import { withoutTimeZone } from '@/lib/dates';
import { isLetterGrade, isLetterScaleId, type LetterScaleId } from '@/lib/gpa';
import {
  isThemeChoice,
  WEEKDAYS,
  type AppData,
  type Note,
  type Reminder,
  type ThemeChoice,
  type UserProfile,
} from '@/lib/types';

export const BACKUP_VERSION = 4;

/** İletisi kullanıcıya olduğu gibi gösterilir. */
export class BackupError extends Error {}

/** Yedeğe giren kayıtlar ve ayarlar. */
export type BackupSource = AppData & {
  activeTermId: number;
  theme: ThemeChoice;
  profile: UserProfile | null;
  morningSummaryEnabled: boolean;
  letterScale: LetterScaleId;
  calc: CalcSettings;
};

/** Yedekte fotoğrafın adresi değil, yalnızca uzantısı durur: ".jpg". Kendisi dosyanın devamındadır. */
type BackupNote = Omit<Note, 'imageUri'> & { photo?: string };
export type BackupData = Omit<BackupSource, 'notes'> & { notes: BackupNote[] };

const LISTS = ['terms', 'holidays', 'courses', 'slots', 'absences', 'finalPlans', 'reminders', 'notes'] as const;

type Check = (value: unknown) => boolean;
const isNumber: Check = (value) => typeof value === 'number';
const isDay: Check = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
const orEmpty = (check: Check): Check => (value) => value == null || check(value);
const areExtras: Check = (value) =>
  Array.isArray(value) && value.every((extra) => isNumber(extra?.score) && isNumber(extra?.weight));

/** Tabloların bozuk haliyle kabul edeceği, hesapları ya da bildirimleri bozan alanlar. */
const FIELDS: Partial<Record<(typeof LISTS)[number], Record<string, Check>>> = {
  terms: { startsOn: orEmpty(isDay), endsOn: orEmpty(isDay) },
  holidays: { startsOn: isDay, endsOn: isDay },
  courses: {
    credits: orEmpty(isNumber),
    letter: orEmpty((value) => isLetterGrade(String(value))),
    score100: orEmpty(isNumber),
    absenceLimit: orEmpty(isNumber),
  },
  slots: { remindMinutes: isNumber },
  finalPlans: { passing: isNumber, midtermScore: isNumber, midtermWeight: isNumber, extras: areExtras },
  reminders: { dueAt: (value) => !Number.isNaN(Date.parse(String(value))), leadHours: isNumber },
};

/** Sürüm 3 ve öncesinde ders hatırlatması saatle yazılıyordu. Sayı değilse bırakılır, aşağıdaki denetim reddeder. */
const hoursToMinutes = ({ remindHours, ...slot }: Record<string, unknown>) => ({
  ...slot,
  remindMinutes: typeof remindHours === 'number' ? remindHours * 60 : remindHours,
});

/** Tek satır döner. Fazla alanları olan bir nesne de verilebilir; yalnızca BackupSource alanları yazılır. */
export function stringifyBackup(data: BackupSource, { withPhotos = false } = {}): string {
  return JSON.stringify({
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    theme: data.theme,
    profile: data.profile,
    morningSummaryEnabled: data.morningSummaryEnabled,
    letterScale: data.letterScale,
    calc: data.calc,
    activeTermId: data.activeTermId,
    terms: data.terms,
    holidays: data.holidays,
    courses: data.courses,
    slots: data.slots.map((slot) => ({ ...slot, weekday: WEEKDAYS.indexOf(slot.weekday) + 1 })),
    absences: data.absences,
    finalPlans: data.finalPlans,
    reminders: data.reminders,
    notes: data.notes.map(({ imageUri, ...note }): BackupNote =>
      withPhotos && imageUri ? { ...note, photo: /\.\w+$/.exec(imageUri)?.[0] ?? '.jpg' } : note
    ),
  });
}

/**
 * Dosyayı okur. Eksik ad ve olmayan derse bağlı kayıt burada aranmaz;
 * onları tablolar geri yükleme sırasında reddeder.
 */
export function parseBackup(raw: string): BackupData {
  let parsed = JSON.parse(raw);
  if (typeof parsed?.version === 'number' && parsed.version > BACKUP_VERSION) {
    throw new BackupError("Bu yedek UniMan'ın daha yeni bir sürümünden. Önce uygulamayı güncelle.");
  }
  // Sürüm 2'de tatiller ve hesap ayarları yoktu.
  if (parsed?.version === 2) parsed = { ...parsed, version: 3, holidays: [] };
  if (parsed?.version === 3 && Array.isArray(parsed.slots)) {
    parsed = { ...parsed, version: BACKUP_VERSION, slots: parsed.slots.map(hoursToMinutes) };
  }
  if (parsed?.version !== BACKUP_VERSION) {
    throw new BackupError('Bu dosya UniMan yedeği değil ya da eski bir deneme sürümünden.');
  }
  for (const list of LISTS) {
    if (!Array.isArray(parsed[list])) throw new Error(`Yedekte ${list} listesi yok`);
  }
  if (!parsed.terms.some((term: { id: unknown }) => term.id === parsed.activeTermId)) {
    throw new Error('Yedekteki etkin dönem listede yok');
  }
  for (const list of LISTS) {
    for (const [field, isValid] of Object.entries(FIELDS[list] ?? {})) {
      if (!parsed[list].every((row: Record<string, unknown>) => isValid(row[field]))) {
        throw new Error(`Yedekte bozuk alan: ${list} ${field}`);
      }
    }
  }
  return {
    theme: isThemeChoice(parsed.theme) ? parsed.theme : 'system',
    profile: parsed.profile ?? null,
    morningSummaryEnabled: parsed.morningSummaryEnabled !== false,
    letterScale: isLetterScaleId(parsed.letterScale) ? parsed.letterScale : 'yok',
    calc: readCalc(parsed.calc),
    activeTermId: parsed.activeTermId,
    terms: parsed.terms,
    holidays: parsed.holidays,
    courses: parsed.courses,
    slots: parsed.slots.map((slot: { weekday: number }) => ({ ...slot, weekday: WEEKDAYS[slot.weekday - 1] })),
    absences: parsed.absences,
    finalPlans: parsed.finalPlans,
    reminders: parsed.reminders.map((item: Reminder) => ({ ...item, dueAt: withoutTimeZone(item.dueAt) })),
    notes: parsed.notes,
  };
}
