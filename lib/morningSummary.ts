import { classDays, classesOn, dayNote, type Calendar } from '@/lib/calendar';
import { formatDurationMinutes, minutesFromClock, pickNowAndNext, todayWeekday } from '@/lib/dates';
import { findNextExam } from '@/lib/homeInsights';
import type { Reminder, ScheduleItem } from '@/lib/types';

export type MorningSummary = {
  title: string;
  body: string;
  classCount: number;
  firstClassTime: string | null;
};

const SUMMARY_HOUR = 7;
const SUMMARY_MINUTE = 30;

/** Önümüzdeki sabahların özetleri; her biri geleceği günün programına göre yazılır. Tatilde ve dönem dışında özet yok. */
export function upcomingMorningSummaries(
  schedule: ScheduleItem[],
  calendar: Calendar,
  reminders: Reminder[],
  days: number,
  now = new Date()
): { at: Date; title: string; body: string }[] {
  const first = new Date(now.getFullYear(), now.getMonth(), now.getDate(), SUMMARY_HOUR, SUMMARY_MINUTE);
  if (first.getTime() <= now.getTime()) first.setDate(first.getDate() + 1);
  return classDays(first, calendar, days).flatMap((day) => {
    const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), SUMMARY_HOUR, SUMMARY_MINUTE);
    const classes = classesOn(day, schedule, calendar);
    // Yarım günde sabah dersi yoksa o gün de tatil sayılır.
    if (classes.length === 0 && dayNote(day, calendar)) return [];
    const { title, body } = buildMorningSummary(classes, reminders, at);
    return [{ at, title, body }];
  });
}

export function buildMorningSummary(
  schedule: ScheduleItem[],
  reminders: Reminder[],
  now = new Date()
): MorningSummary {
  const today = todayWeekday(now);
  if (!today) {
    return {
      title: 'Hafta sonu',
      body: 'Bugün ders yok. Dinlen veya haftaya hazırlan.',
      classCount: 0,
      firstClassTime: null,
    };
  }

  const todays = schedule
    .filter((item) => item.weekday === today)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  if (todays.length === 0) {
    return {
      title: 'Bugün ders yok',
      body: 'Programa ders ekleyerek sabah özetini zenginleştirebilirsin.',
      classCount: 0,
      firstClassTime: null,
    };
  }

  const { current, next } = pickNowAndNext(todays, now);
  const exam = findNextExam(reminders, now);

  const parts: string[] = [`Bugün ${todays.length} dersin var.`];
  if (current) {
    const left = minutesFromClock(current.endTime);
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const start = minutesFromClock(current.startTime);
    if (start !== null && left !== null && left > start) {
      parts.push(`Şu an: ${current.title} (${formatDurationMinutes(left - nowMin)} kaldı).`);
    } else {
      parts.push(`Şu an: ${current.title}.`);
    }
  } else if (next) {
    parts.push(`İlk ders: ${next.title} saat ${next.startTime}.`);
  }

  if (exam) {
    parts.push(`Sıradaki sınav: ${exam.title} (${exam.countdown}).`);
  }

  return {
    title: `Günaydın — ${todays.length} ders`,
    body: parts.join(' '),
    classCount: todays.length,
    firstClassTime: todays[0]?.startTime ?? null,
  };
}
