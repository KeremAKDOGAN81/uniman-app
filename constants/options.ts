import type { Option } from '@/components/ui';
import { LETTER_SCALE_PRESETS, type LetterScaleId } from '@/lib/gpa';
import type { ReminderKind, ReminderLeadHours, RemindMinutes } from '@/lib/types';

/** Dersten ne kadar önce haber verileceği. */
export const CLASS_REMINDERS: Option<RemindMinutes>[] = [
  { key: 0, label: 'Hatırlatma yok' },
  { key: 10, label: '10 dakika önce' },
  { key: 15, label: '15 dakika önce' },
  { key: 30, label: '30 dakika önce' },
  { key: 60, label: '1 saat önce' },
  { key: 120, label: '2 saat önce' },
  { key: 180, label: '3 saat önce' },
];

/** Sınav ve ödevde, zamanı gelince verilen habere ek olarak. */
export const EARLY_REMINDERS: Option<ReminderLeadHours>[] = [
  { key: 0, label: 'Yalnızca zamanında' },
  { key: 1, label: '1 saat önce' },
  { key: 24, label: '1 gün önce' },
];

export const LETTER_SCALES: Option<LetterScaleId>[] = [
  ...LETTER_SCALE_PRESETS.map((preset) => ({ key: preset.id, label: preset.label })),
  { key: 'own', label: 'Kendi okulum' },
];

export const REMINDER_KINDS: Option<ReminderKind>[] = [
  { key: 'sinav', label: 'Sınav' },
  { key: 'odev', label: 'Ödev' },
];
