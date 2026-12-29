import { clockText, minutesFromClock } from '@/lib/dates';
import { WEEKDAYS, type ScheduleItem, type Weekday } from '@/lib/types';

/** Formdaki bir ders saati. */
export type ClassTime = Pick<ScheduleItem, 'weekday' | 'startTime' | 'endTime'>;

const FIRST_START = 9 * 60;
const USUAL_MINUTES = 50;
const BREAK_MINUTES = 10;
const LATEST = 23 * 60 + 55;

/** Bitişi hatalı kayıt 50 dakika sayılır, gün çizgisindeki gibi. */
function range({ startTime, endTime }: ClassTime): { start: number; end: number } {
  const start = minutesFromClock(startTime) ?? 0;
  const end = minutesFromClock(endTime);
  return { start, end: end === null || end <= start ? start + USUAL_MINUTES : end };
}

/** Yeni ders için önerilen saat: o günün son dersinden 10 dakika sonra, son girilen ders kadar. */
export function nextClassTime(schedule: ScheduleItem[], weekday: Weekday): Omit<ClassTime, 'weekday'> {
  const ends = schedule.filter((item) => item.weekday === weekday).map((item) => range(item).end);
  const newest = schedule.reduce<ScheduleItem | null>((last, item) => (last && last.id > item.id ? last : item), null);
  const { start: from, end: until } = newest ? range(newest) : { start: 0, end: USUAL_MINUTES };
  const minutes = until - from;
  const after = ends.length > 0 ? Math.max(...ends) + BREAK_MINUTES : FIRST_START;
  const start = after + minutes > LATEST ? FIRST_START : after;
  return { startTime: clockText(start), endTime: clockText(Math.min(start + minutes, LATEST)) };
}

/** Başlangıç değişince ders süresiyle birlikte kayar. */
export function moveStart(time: Omit<ClassTime, 'weekday'>, next: string): Omit<ClassTime, 'weekday'> {
  const from = minutesFromClock(time.startTime);
  const until = minutesFromClock(time.endTime);
  const start = minutesFromClock(next);
  if (from === null || until === null || start === null || until <= from) return { ...time, startTime: next };
  return { startTime: next, endTime: clockText(Math.min(start + until - from, LATEST)) };
}

/** Derse başka gün eklenince önerilen gün: önce sıradaki hafta içi, sonra hafta sonu; hepsi yazıldıysa null. */
export function nextFreeDay(used: Weekday[]): Weekday | null {
  const workdays = WEEKDAYS.slice(0, 5);
  const from = workdays.indexOf(used[used.length - 1]) + 1;
  const order = [...workdays.slice(from), ...workdays.slice(0, from), ...WEEKDAYS.slice(5)];
  return order.find((day) => !used.includes(day)) ?? null;
}

const overlap = (a: ClassTime, b: ClassTime) =>
  a.weekday === b.weekday && range(a).start < range(b).end && range(b).start < range(a).end;

/** Yazılan saatlerle çakışan bütün dersler, gün ve saat sırasıyla. `exceptId`: düzenlenen dersin kendisi. */
export function clashingClasses(times: ClassTime[], schedule: ScheduleItem[], exceptId?: number): ScheduleItem[] {
  return schedule
    .filter((item) => item.id !== exceptId && times.some((time) => overlap(time, item)))
    .sort(
      (a, b) =>
        WEEKDAYS.indexOf(a.weekday) - WEEKDAYS.indexOf(b.weekday) || a.startTime.localeCompare(b.startTime)
    );
}

export function clashMessage(clashes: ScheduleItem[]): string {
  const list = clashes.map((item) => `${item.weekday} ${item.startTime}–${item.endTime} arasında ${item.title}`);
  return `${list.join(', ')} var.`;
}

export function addedMessage(title: string, times: ClassTime[]): string {
  const [{ weekday, startTime, endTime }] = times;
  const what = times.length === 1 ? `${weekday} ${startTime}–${endTime}` : `${times.length} ders saati`;
  return `${title} eklendi: ${what}`;
}

/** Formda aynı güne, üst üste binen iki saat yazıldı. */
export function overlapEachOther(times: ClassTime[]): boolean {
  return times.some((time, index) => times.slice(index + 1).some((other) => overlap(time, other)));
}
