import { isLetterScaleId, type LetterScaleId } from '@/lib/gpa';
import type { BackupNote } from '@/lib/noteImages';
import { WEEKDAYS, type AppData, type ThemeName, type UserProfile } from '@/lib/types';

export const BACKUP_VERSION = 2;

/** İletisi kullanıcıya olduğu gibi gösterilir. */
export class BackupError extends Error {}

export type BackupData = Omit<AppData, 'notes'> & {
  notes: BackupNote[];
  activeTermId: number;
  theme: ThemeName;
  profile: UserProfile | null;
  morningSummaryEnabled: boolean;
  letterScale: LetterScaleId;
};

const LISTS = ['terms', 'courses', 'slots', 'absences', 'finalPlans', 'reminders', 'notes'] as const;

/** Bildirim numaraları telefona özgüdür, dosyaya yazılmaz. */
function withoutNotification<T extends { notificationId: string | null }>({ notificationId, ...row }: T) {
  return row;
}

/** Fazla alanları olan bir nesne de verilebilir; dosyaya yalnızca BackupData alanları yazılır. */
export function stringifyBackup(data: BackupData): string {
  return JSON.stringify(
    {
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      theme: data.theme,
      profile: data.profile,
      morningSummaryEnabled: data.morningSummaryEnabled,
      letterScale: data.letterScale,
      activeTermId: data.activeTermId,
      terms: data.terms,
      courses: data.courses,
      slots: data.slots.map((slot) => ({
        ...withoutNotification(slot),
        weekday: WEEKDAYS.indexOf(slot.weekday) + 1,
      })),
      absences: data.absences,
      finalPlans: data.finalPlans,
      reminders: data.reminders.map(withoutNotification),
      notes: data.notes,
    },
    null,
    2
  );
}

/**
 * Dosyayı okur. Eksik alan ve olmayan derse bağlı kayıt burada aranmaz;
 * onları tablolar geri yükleme sırasında reddeder.
 */
export function parseBackup(raw: string): BackupData {
  const parsed = JSON.parse(raw);
  if (typeof parsed?.version === 'number' && parsed.version > BACKUP_VERSION) {
    throw new BackupError("Bu yedek UniMan'ın daha yeni bir sürümünden. Önce uygulamayı güncelle.");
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
  for (const plan of parsed.finalPlans) {
    if (!Array.isArray(plan.extras)) throw new Error('Yedekteki final hesabı eksik');
  }
  for (const reminder of parsed.reminders) {
    if (Number.isNaN(Date.parse(reminder.dueAt))) throw new Error('Yedekteki hatırlatmanın tarihi geçersiz');
  }
  return {
    theme: parsed.theme === 'dark' ? 'dark' : 'light',
    profile: parsed.profile ?? null,
    morningSummaryEnabled: parsed.morningSummaryEnabled !== false,
    letterScale: isLetterScaleId(parsed.letterScale) ? parsed.letterScale : 'yok',
    activeTermId: parsed.activeTermId,
    terms: parsed.terms,
    courses: parsed.courses,
    slots: parsed.slots.map((slot: { weekday: number }) => ({
      ...slot,
      weekday: WEEKDAYS[slot.weekday - 1],
      notificationId: null,
    })),
    absences: parsed.absences,
    finalPlans: parsed.finalPlans,
    reminders: parsed.reminders.map((reminder: object) => ({ ...reminder, notificationId: null })),
    notes: parsed.notes,
  };
}
