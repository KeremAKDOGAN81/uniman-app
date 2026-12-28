import { formatCountdown, formatDateTime, isUpcoming } from '@/lib/dates';
import type { Reminder } from '@/lib/types';

export type NextExamInsight = {
  id: number;
  title: string;
  dueAt: string;
  countdown: string;
  dateLabel: string;
};

export function findNextExam(reminders: Reminder[], now = new Date()): NextExamInsight | null {
  const next = reminders
    .filter((item) => !item.done && item.kind === 'sinav' && isUpcoming(item.dueAt, now))
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt))[0];

  if (!next) return null;

  return {
    id: next.id,
    title: next.title,
    dueAt: next.dueAt,
    countdown: formatCountdown(next.dueAt, now),
    dateLabel: formatDateTime(next.dueAt),
  };
}
