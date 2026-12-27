import { formatCountdown, formatDateTime, isUpcoming } from '@/lib/dates';
import { computeGpa4, formatGpa } from '@/lib/gpa';
import { nearAbsenceLimit } from '@/lib/attendance';
import { weeklySummaryLine } from '@/lib/copy';
import type { Absence, Course, Reminder } from '@/lib/types';

export type WeeklySummary = {
  classCount: number;
  examCount: number;
  openReminders: number;
  attendanceWarnings: number;
  gpaLabel: string | null;
  line: string;
};

export type NextExamInsight = {
  id: number;
  title: string;
  dueAt: string;
  countdown: string;
  dateLabel: string;
};

function isWithinDays(iso: string, days: number, now = new Date()): boolean {
  const due = new Date(iso).getTime();
  const limit = now.getTime() + days * 24 * 60 * 60 * 1000;
  return due >= now.getTime() && due <= limit;
}

export function computeWeeklySummary(input: {
  scheduleCount: number;
  reminders: Reminder[];
  courses: Course[];
  absences: Absence[];
  now?: Date;
}): WeeklySummary {
  const now = input.now ?? new Date();
  const openReminders = input.reminders.filter((item) => !item.done && isUpcoming(item.dueAt, now));
  const examCount = openReminders.filter(
    (item) => item.kind === 'sinav' && isWithinDays(item.dueAt, 7, now)
  ).length;
  const attendanceWarnings = nearAbsenceLimit(input.courses, input.absences).length;
  const gpa4 = computeGpa4(input.courses);
  const gpaLabel = gpa4 === null ? null : formatGpa(gpa4);

  const line = weeklySummaryLine({
    scheduleCount: input.scheduleCount,
    examCount,
    gpaLabel,
    attendanceWarnings,
  });

  return {
    classCount: input.scheduleCount,
    examCount,
    openReminders: openReminders.length,
    attendanceWarnings,
    gpaLabel,
    line,
  };
}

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
