import { classesOn, type Calendar } from '@/lib/calendar';
import { minutesFromClock, parseDateInput, recentDateInputs } from '@/lib/dates';
import { parseNumber, parseScore } from '@/lib/parseNumber';
import type { ClassSlot, ScheduleItem } from '@/lib/types';

/** Kalan devamsızlık hakkı; hak girilmediyse limit null. */
export function absenceStatus(limit: number | null, used: number): string {
  if (limit === null) return 'Hak girilmedi';
  const left = limit - used;
  if (left > 0) return `${left} hak kaldı`;
  return left === 0 ? 'Hakkın doldu' : `Hakkını ${-left} aştın`;
}

/** Dersin yapıldığı geçmiş günler, bugünden geriye; tatiller ve dönem dışı atlanır. `schedule` yalnızca o dersin saatleridir. */
export function daysHeld(schedule: ScheduleItem[], calendar: Calendar): string[] {
  return recentDateInputs().filter((day) => classesOn(parseDateInput(day)!, schedule, calendar).length > 0);
}

/** Haftalık ders saati ve en uzun günün saati. */
type WeeklyLoad = { hours: number; longestDay: number };

/** Programdaki saatlerden bulunur; program boşsa null. */
export function weeklyLoad(slots: ClassSlot[]): WeeklyLoad | null {
  if (slots.length === 0) return null;
  const days = new Map<string, number>();
  for (const { weekday, startTime, endTime } of slots) {
    const minutes = (minutesFromClock(endTime) ?? 0) - (minutesFromClock(startTime) ?? 0);
    // 50 dakika ders, 10 dakika ara: 09:00–11:50 üç ders saatidir.
    const hours = Math.max(1, Math.round((minutes + 10) / 60));
    days.set(weekday, (days.get(weekday) ?? 0) + hours);
  }
  const perDay = [...days.values()];
  return { hours: perDay.reduce((sum, hours) => sum + hours, 0), longestDay: Math.max(...perDay) };
}

/**
 * Devam zorunluluğunu bozmadan kaçırılabilecek ders saati ve gün.
 * Günlerin saati eşit değilse en uzununa göre sayılır; hangi günler kaçırılırsa kaçırılsın sınır aşılmaz.
 */
export function absenceRight({
  weeks,
  hours,
  longestDay,
  attendance,
}: {
  weeks: number;
  /** Haftalık ders saati. */
  hours: number;
  longestDay: number;
  /** Devam zorunluluğu, yüzde. */
  attendance: number;
}): { total: number; missable: number; days: number } {
  const total = weeks * hours;
  // Küsurat hatası (8,9999999) bir saat eksiltmesin.
  const missable = Math.floor((total * (100 - attendance)) / 100 + 1e-9);
  return { total, missable, days: Math.floor(missable / longestDay + 1e-9) };
}

type RightTexts = { weeks: string; hours: string; attendance: string };

function readRightTexts(texts: RightTexts) {
  const weeks = parseNumber(texts.weeks);
  const hours = parseNumber(texts.hours);
  return {
    weeks: weeks !== null && weeks >= 1 && weeks <= 52 ? weeks : null,
    hours: hours !== null && hours > 0 ? hours : null,
    attendance: parseScore(texts.attendance),
  };
}

/** Hak hesaplanamıyorsa neyin yazılması gerektiği. */
export function absenceHint(texts: RightTexts): string {
  const { weeks, attendance } = readRightTexts(texts);
  if (weeks === null) return 'Hafta sayısı 1 ile 52 arasında olmalı.';
  if (attendance === null) return 'Devam yüzdesi 0 ile 100 arasında olmalı.';
  return 'Haftalık ders saatini yazınca hakkın hesaplanır.';
}

/** Formda yazılan sayılardan hesaplanan hak; eksik ya da geçersiz sayı varsa null. */
export function readAbsenceRight(
  texts: RightTexts,
  load: WeeklyLoad | null
): ({ weeks: number; attendance: number } & ReturnType<typeof absenceRight>) | null {
  const { weeks, hours, attendance } = readRightTexts(texts);
  if (weeks === null || hours === null || attendance === null) return null;
  // Haftalık saat elle değişirse en uzun gün aynı oranda değişir; programda olmayan ders haftada bir gün sayılır.
  const longestDay = load ? (hours * load.longestDay) / load.hours : hours;
  return { weeks, attendance, ...absenceRight({ weeks, hours, attendance, longestDay }) };
}

/** Formun durumu. Elle yazılmayan saat ve hak null'dur: programdan ve hesaptan gelir, ders değişince değişir. */
export type AbsenceForm = { weeks: string; attendance: string; ownHours: string | null; ownLimit: string | null };

const DEFAULT_LIMIT = 4;

/** Formda görünen saat ve hak, hesaplanabiliyorsa hesabın kendisi. */
export function readAbsenceForm({ weeks, attendance, ownHours, ownLimit }: AbsenceForm, load: WeeklyLoad | null) {
  const hours = ownHours ?? String(load?.hours ?? '');
  const right = readAbsenceRight({ weeks, hours, attendance }, load);
  return { hours, right, limit: ownLimit ?? String(right?.days ?? DEFAULT_LIMIT) };
}

/** Hesabın sayılarından biri değişince hak yeniden hesaplanır; sayı yarım yazılmışken ekrandaki durur. */
export function changeAbsenceForm(form: AbsenceForm, part: Partial<AbsenceForm>, load: WeeklyLoad | null): AbsenceForm {
  const next = { ...form, ...part };
  const before = readAbsenceForm(form, load);
  if (readAbsenceForm(next, load).right) return { ...next, ownLimit: null };
  return before.right ? { ...next, ownLimit: before.limit } : next;
}
