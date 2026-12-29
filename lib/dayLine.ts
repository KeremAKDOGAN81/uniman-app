import { classesOn, LOOK_AHEAD_DAYS, type Calendar } from '@/lib/calendar';
import { calendarDays, clockText, isUpcoming, minutesFromClock, minutesOfDay, todayWeekday } from '@/lib/dates';
import { pointsFromLetter } from '@/lib/gpa';
import { LETTER_GRADES, type LetterGrade, type Reminder, type ScheduleItem } from '@/lib/types';

const DEFAULT_CLASS_MINUTES = 50;

export type LineClass = {
  kind: 'class';
  key: string;
  item: ScheduleItem;
  minutes: number;
  state: 'past' | 'live' | 'next';
  minutesLeft: number;
};

export type LineGap = { kind: 'gap'; key: string; minutes: number };
export type LineRow = LineClass | LineGap;

export type DayLine = {
  rows: LineRow[];
  /** Şu anın yeri: bir satırın içinde, derslerden önce ya da sonra; başka günde yok. */
  marker: { row: string; ratio: number } | 'before' | 'after' | null;
  endTime: string | null;
};

/** Bir günün derslerini boş saatlerle birlikte tek çizgiye dizer. Gün bugün değilse `now` null verilir. */
export function buildDayLine(items: ScheduleItem[], now: Date | null): DayLine {
  const classes = items
    .map((item) => {
      const start = minutesFromClock(item.startTime) ?? 0;
      const end = minutesFromClock(item.endTime);
      return { item, start, end: end === null || end <= start ? start + DEFAULT_CLASS_MINUTES : end };
    })
    .sort((a, b) => a.start - b.start);
  if (classes.length === 0) return { rows: [], marker: null, endTime: null };

  const at = now ? minutesOfDay(now) : null;

  const rows: LineRow[] = [];
  let marker: DayLine['marker'] = null;
  const mark = (key: string, start: number, end: number) => {
    if (at !== null && marker === null && at >= start && at < end) {
      marker = { row: key, ratio: (at - start) / (end - start) };
    }
  };

  let lineEnd = classes[0].start;
  for (const [index, { item, start, end }] of classes.entries()) {
    if (start > lineEnd) {
      const key = `bos-${item.id}`;
      rows.push({ kind: 'gap', key, minutes: start - lineEnd });
      mark(key, lineEnd, start);
    }
    const key = `ders-${item.id}`;
    const state = at === null || at < start ? 'next' : at < end ? 'live' : 'past';
    rows.push({
      kind: 'class',
      key,
      item,
      minutes: end - start,
      state,
      minutesLeft: at === null ? end - start : end - at,
    });
    lineEnd = Math.max(lineEnd, end);
    // Çakışan derslerde satırın çizgisi, sıradaki ders başlayınca biter.
    mark(key, start, Math.min(lineEnd, classes[index + 1]?.start ?? lineEnd));
  }

  if (at !== null && marker === null) marker = at < classes[0].start ? 'before' : 'after';
  return { rows, marker, endTime: clockText(lineEnd) };
}

/** Büyük yazılacak ders: süren son başlamış ders. Çakışan ötekiler küçük kalır. */
export function liveRow(rows: LineRow[]): string | null {
  return rows.filter((row) => row.kind === 'class' && row.state === 'live').pop()?.key ?? null;
}

export function shortDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} dk`;
  return rest === 0 ? `${hours} sa` : `${hours} sa ${rest} dk`;
}

/** Bugünden sonraki ilk dersli gün; tatiller ve dönem arası atlanır. */
export function nextClassDay(
  schedule: ScheduleItem[],
  now: Date,
  calendar: Calendar
): { label: string; date: Date; items: ScheduleItem[] } | null {
  if (schedule.length === 0) return null;
  for (let offset = 1; offset <= LOOK_AHEAD_DAYS; offset++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    const day = todayWeekday(date);
    const items = classesOn(date, schedule, calendar);
    if (day && items.length > 0) {
      return {
        label: offset === 1 ? 'Yarın' : day,
        date,
        items: items.sort((a, b) => a.startTime.localeCompare(b.startTime)),
      };
    }
  }
  return null;
}

export function dayLabel(date: Date, now: Date): string {
  const days = calendarDays(now, date);
  if (days === 0) return 'Bugün';
  if (days === 1) return 'Yarın';
  if (days === -1) return 'Dün';
  return date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
}

export function dueLabel(iso: string, now: Date): { day: string; detail: string } {
  const due = new Date(iso);
  const time = clockText(minutesOfDay(due));
  const day = dayLabel(due, now);
  const minutes = Math.floor((due.getTime() - now.getTime()) / 60000);
  if (minutes < 0) return { day, detail: `${time}, zamanı geçti` };
  const days = calendarDays(now, due);
  if (days === 0) return { day, detail: `${time}, ${minutes === 0 ? 'şimdi' : `${shortDuration(minutes)} sonra`}` };
  return { day, detail: days === 1 ? time : `${time}, ${days} gün sonra` };
}

/** Ders olmayan günde öne çıkan sınav; ondan önce dersli bir gün varsa null. */
export function examAhead(reminders: Reminder[], nextClassDay: Date | null, now: Date): Reminder | null {
  const [exam] = reminders
    .filter((item) => item.kind === 'sinav' && !item.done && isUpcoming(item.dueAt, now))
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  if (!exam || (nextClassDay && new Date(exam.dueAt) >= nextClassDay)) return null;
  return exam;
}

/** Kalan süre ve zamanı; o gün saatle, öncesinde günle sayılır. */
export function countdownTo(dueAt: string, now: Date): { today: boolean; left: string; when: string } {
  const due = new Date(dueAt);
  const time = clockText(minutesOfDay(due));
  const days = calendarDays(now, due);
  if (days <= 0) {
    const minutes = minutesOfDay(due) - minutesOfDay(now);
    return { today: true, left: minutes > 0 ? `${shortDuration(minutes)} kaldı` : 'Şimdi', when: time };
  }
  if (days === 1) return { today: false, left: 'Yarın', when: time };
  const day = due.toLocaleDateString('tr-TR', days < 7 ? { weekday: 'long' } : { day: 'numeric', month: 'long' });
  return { today: false, left: `${days} gün kaldı`, when: `${day} ${time}` };
}

/** Ana sayfada görünen ilk işler; büyük yazılan sınav daha geride kalmışsa sonuncunun yerini alır. */
export function shownReminders(listed: Reminder[], exam: Reminder | null, count: number): Reminder[] {
  const first = listed.slice(0, count);
  if (!exam || first.includes(exam) || !listed.includes(exam)) return first;
  return [...first.slice(0, count - 1), exam];
}

/** Dönemin son ders gününden sonraki sınavların hepsi geçti mi? Hiç yazılmamışsa hayır. */
export function examsOver(reminders: Reminder[], endsOn: string | null, now: Date): boolean {
  if (!endsOn) return false;
  const exams = reminders.filter((item) => item.kind === 'sinav' && item.dueAt.slice(0, 10) > endsOn);
  return exams.length > 0 && exams.every((item) => item.done || !isUpcoming(item.dueAt, now));
}

/** Not cetvelinde gösterilecek harfler: CC'ye kadar, daha düşük not varsa ona kadar. */
export function gradeStops(letters: LetterGrade[]): LetterGrade[] {
  const lowest = Math.max(LETTER_GRADES.indexOf('CC'), ...letters.map((letter) => LETTER_GRADES.indexOf(letter)));
  return LETTER_GRADES.slice(0, lowest + 1);
}

/** Ortalamanın hangi iki harf notu arasında, üsttekinden ne kadar aşağıda olduğu. */
export function gpaBetweenStops(gpa: number): { above: LetterGrade; below: LetterGrade; ratio: number } {
  const below = LETTER_GRADES.find((letter) => pointsFromLetter(letter) <= gpa) ?? 'FF';
  const above = [...LETTER_GRADES].reverse().find((letter) => pointsFromLetter(letter) >= gpa) ?? 'AA';
  const span = pointsFromLetter(above) - pointsFromLetter(below);
  return { above, below, ratio: span === 0 ? 0 : (pointsFromLetter(above) - gpa) / span };
}
