import { comingDateInputs, formatTurkishDay, parseTurkishDay, toDateInput, typeTurkishDay } from '@/lib/dates';

/** Sınav formunda seçilen gün. Şeritten seçildiyse `typed` boştur; yazılan tarih yarım ya da hatalıysa `day` null'dur. */
export type DayChoice = { day: string | null; typed: string };

export const pickDay = (day: string): DayChoice => ({ day, typed: '' });

export function typeDay(text: string): DayChoice {
  const typed = typeTurkishDay(text);
  return { day: parseTurkishDay(typed), typed };
}

/** Şeritteki günler: önümüzdeki 60 gün. Zamanı geçmiş kaydın günü de başta durur. */
export function reminderDays(saved: string | null): string[] {
  const coming = comingDateInputs();
  return saved && saved < toDateInput() ? [saved, ...coming] : coming;
}

/** Düzenlenen kaydın günü; şeridin yetmediği ileri bir günse tarih alanında yazılı gelir. */
export function savedDay(day: string): DayChoice {
  return reminderDays(day).includes(day) ? pickDay(day) : { day, typed: formatTurkishDay(day) };
}
