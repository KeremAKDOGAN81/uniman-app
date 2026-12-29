import { classesOn, LOOK_AHEAD_DAYS, type Calendar } from '@/lib/calendar';
import { toLocalDateTime } from '@/lib/dates';
import { findNextExam } from '@/lib/homeInsights';
import type { Reminder, ScheduleItem } from '@/lib/types';

type MorningSummary = { at: Date; title: string; body: string };

const SUMMARY_HOUR = 7;
const SUMMARY_MINUTE = 30;

/**
 * Önümüzdeki en çok `count` sabahın özeti; her biri geleceği güne göre yazılır.
 * Dersi, sınavı ve ödevi olmayan günde özet yok. Tatil ve dönem dışı dersleri kaldırır, sınavı ve ödevi kaldırmaz.
 */
export function upcomingMorningSummaries(
  schedule: ScheduleItem[],
  calendar: Calendar,
  reminders: Reminder[],
  count: number,
  now = new Date()
): MorningSummary[] {
  const summaries: MorningSummary[] = [];
  for (let offset = 0; offset <= LOOK_AHEAD_DAYS && summaries.length < count; offset++) {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, SUMMARY_HOUR, SUMMARY_MINUTE);
    if (at <= now) continue;
    const summary = morningSummary(classesOn(at, schedule, calendar), reminders, at);
    if (summary) summaries.push(summary);
  }
  return summaries;
}

function morningSummary(classes: ScheduleItem[], reminders: Reminder[], at: Date): MorningSummary | null {
  const from = toLocalDateTime(at);
  const today = reminders
    .filter(({ done, dueAt }) => !done && dueAt.slice(0, 10) === from.slice(0, 10) && dueAt >= from)
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  const exams = today.filter(({ kind }) => kind === 'sinav');
  const homework = today.filter(({ kind }) => kind === 'odev');
  const counts = [
    exams.length > 0 && `${exams.length} sınav`,
    homework.length > 0 && `${homework.length} ödev`,
    classes.length > 0 && `${classes.length} ders`,
  ].filter(Boolean);
  if (counts.length === 0) return null;

  const clock = ({ dueAt }: Reminder) => dueAt.slice(11, 16);
  const parts = [
    ...exams.map((item) => `Sınav: ${item.title} saat ${clock(item)}.`),
    ...homework.map((item) => `Ödev: ${item.title} saat ${clock(item)}.`),
  ];
  const [first] = [...classes].sort((a, b) => a.startTime.localeCompare(b.startTime));
  if (first) parts.push(`Bugün ${classes.length} dersin var. İlk ders: ${first.title} saat ${first.startTime}.`);
  const next = exams.length === 0 && findNextExam(reminders, at);
  if (next) parts.push(`Sıradaki sınav: ${next.title} (${next.countdown}).`);

  return { at, title: `Günaydın — ${counts.join(', ')}`, body: parts.join(' ') };
}
