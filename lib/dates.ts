import { WEEKDAYS, type ScheduleItem, type Weekday } from '@/lib/types';

const ALL_DAYS: Weekday[] = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

export const WEEKDAY_SHORT: Record<Weekday, string> = {
  Pazartesi: 'Pzt',
  Salı: 'Sal',
  Çarşamba: 'Çar',
  Perşembe: 'Per',
  Cuma: 'Cum',
  Cumartesi: 'Cmt',
  Pazar: 'Paz',
};

/** Bugünden başlayan yedi gün. Program her hafta aynı, bu yüzden geçmiş gün gösterilmez. */
export function comingWeek(now = new Date()): { key: Weekday; label: string; dayNum: number; date: Date }[] {
  return Array.from({ length: 7 }, (_, offset) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    const key = ALL_DAYS[date.getDay()];
    return { key, label: WEEKDAY_SHORT[key], dayNum: date.getDate(), date };
  });
}

export function todayWeekday(now = new Date()): Weekday | null {
  const name = ALL_DAYS[now.getDay()];
  return WEEKDAYS.includes(name as Weekday) ? (name as Weekday) : null;
}

export function padTime(value: string): string {
  const normalized = value.trim().replace(/[.,]/g, ':');
  const [h = '00', m = '00'] = normalized.split(':');
  return `${h.padStart(2, '0')}:${m.padStart(2, '0')}`;
}

export function parseLocalDateTime(date: string, time: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  const timeMatch = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match || !timeMatch) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) {
    return null;
  }

  const result = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (Number.isNaN(result.getTime())) return null;
  return result;
}

export function toDateInput(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Sınav ve ödevin saklanan zamanı, ders saatleri gibi dilimsiz: "2027-01-14T10:00:00".
 * Başka ülkede de yazıldığı saatte kalır. Hep aynı uzunluktadır, yazı sırası zaman sırasıdır.
 */
export function toLocalDateTime(date: Date): string {
  const clock = [date.getHours(), date.getMinutes(), date.getSeconds()];
  return `${toDateInput(date)}T${clock.map((part) => String(part).padStart(2, '0')).join(':')}`;
}

/** Eski kayıtlardaki UTC anını telefonun şu anki saatine çevirir; dilimsiz yazılmış zaman olduğu gibi kalır. */
export function withoutTimeZone(value: string): string {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(value) ? value : toLocalDateTime(new Date(value));
}

/** İki günün arasındaki gün sayısı; saatlerine bakılmaz. */
export function calendarDays(from: Date, to: Date): number {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const end = new Date(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
}

export function dayFromNow({ months = 0, days = 0 }): string {
  const now = new Date();
  return toDateInput(new Date(now.getFullYear(), now.getMonth() + months, now.getDate() + days));
}

export function parseDateInput(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "8.2.2027" → "2027-02-08"; ayraç nokta, eğik çizgi ya da tire. Takvimde yoksa ya da yılı 2000'den küçükse null. */
export function parseTurkishDay(value: string): string | null {
  const match = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(value.trim());
  if (!match) return null;
  const [day, month, year] = match.slice(1).map(Number);
  if (year < 2000) return null;
  const date = new Date(year, month - 1, day);
  return date.getMonth() === month - 1 && date.getDate() === day ? toDateInput(date) : null;
}

/** Yazılmakta olan tarih: rakamlar yeter, noktalar kendiliğinden gelir. */
export function typeTurkishDay(text: string): string {
  const digits = text.replace(/(^|[./-])(\d)(?=[./-])/g, '$10$2').replace(/\D/g, '').slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join('.');
}

/** "2027-02-08" → "08.02.2027" */
export function formatTurkishDay(value: string): string {
  return value.split('-').reverse().join('.');
}

export function formatMissedDay(value: string): string {
  const date = parseDateInput(value);
  if (!date) return value;
  const today = toDateInput();
  const yest = new Date();
  yest.setDate(yest.getDate() - 1);
  if (value === today) return 'Bugün';
  if (value === toDateInput(yest)) return 'Dün';
  return date.toLocaleDateString('tr-TR', { weekday: 'short', day: 'numeric', month: 'short' });
}

/** Bugünden başlayarak ileri günler. */
export function comingDateInputs(days = 60): string[] {
  const now = new Date();
  return Array.from({ length: days }, (_, offset) =>
    toDateInput(new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset))
  );
}

/** "Bugün", "Yarın" ya da "Çar 14 Eki". */
export function formatDay(value: string): string {
  const now = new Date();
  if (value === toDateInput(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1))) return 'Yarın';
  return formatMissedDay(value);
}

export function recentDateInputs(daysBack = 70): string[] {
  const dates: string[] = [];
  const now = new Date();
  for (let offset = 0; offset <= daysBack; offset++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    dates.push(toDateInput(day));
  }
  return dates;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString('tr-TR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function isUpcoming(iso: string, now = new Date()): boolean {
  return new Date(iso).getTime() >= now.getTime() - 60 * 1000;
}

export function minutesFromClock(time: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

/** 545 → "09:05" */
export function clockText(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

export function minutesOfDay(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

export function formatDurationMinutes(total: number): string {
  if (total <= 0) return 'şimdi';
  const days = Math.floor(total / (60 * 24));
  const hours = Math.floor((total % (60 * 24)) / 60);
  const minutes = total % 60;
  if (days > 0) return hours > 0 ? `${days} gün ${hours} saat` : `${days} gün`;
  if (hours > 0) return minutes > 0 ? `${hours} saat ${minutes} dakika` : `${hours} saat`;
  return `${minutes} dakika`;
}

export function formatCountdown(iso: string, now = new Date()): string {
  const diffMs = new Date(iso).getTime() - now.getTime();
  if (diffMs <= 0) return 'Zamanı geçti';
  return formatDurationMinutes(Math.floor(diffMs / 60000));
}

export function pickNowAndNext(
  items: ScheduleItem[],
  now = new Date()
): { current: ScheduleItem | null; next: ScheduleItem | null } {
  const nowMin = minutesOfDay(now);
  const sorted = [...items].sort((a, b) => a.startTime.localeCompare(b.startTime));
  const current =
    sorted.find((item) => {
      const start = minutesFromClock(item.startTime);
      const end = minutesFromClock(item.endTime);
      if (start === null) return false;
      const finish = end === null || end <= start ? start + 50 : end;
      return nowMin >= start && nowMin < finish;
    }) ?? null;
  const next =
    sorted.find((item) => {
      const start = minutesFromClock(item.startTime);
      return start !== null && start > nowMin && item.id !== current?.id;
    }) ?? null;
  return { current, next };
}
