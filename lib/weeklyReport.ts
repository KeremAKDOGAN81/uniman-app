import { computeWeeklySummary } from '@/lib/homeInsights';
import { formatLongDate, isUpcoming } from '@/lib/dates';
import { findFreeHoursToday } from '@/lib/freeHours';
import { formatGpa } from '@/lib/gpa';
import type { Absence, Course, Note, Reminder, ScheduleItem } from '@/lib/types';
import { WEEKDAYS } from '@/lib/types';

export type WeeklyReport = {
  generatedAt: string;
  headline: string;
  sections: { title: string; lines: string[] }[];
};

/** Program, dersler ve notlar etkin dönemindir. */
export function buildWeeklyReport(input: {
  schedule: ScheduleItem[];
  reminders: Reminder[];
  courses: Course[];
  absences: Absence[];
  notes: Note[];
  /** Bütün dönemlerin ortalaması; hiç not yoksa null. */
  overallGpa: number | null;
  termName: string;
  now?: Date;
}): WeeklyReport {
  const now = input.now ?? new Date();
  const summary = computeWeeklySummary({
    scheduleCount: input.schedule.length,
    reminders: input.reminders,
    courses: input.courses,
    absences: input.absences,
    now,
  });

  const openExams = input.reminders.filter(
    (item) => !item.done && item.kind === 'sinav' && isUpcoming(item.dueAt, now)
  );
  const openTasks = input.reminders.filter(
    (item) => !item.done && item.kind === 'odev' && isUpcoming(item.dueAt, now)
  );
  const freeToday = findFreeHoursToday(input.schedule);

  const byDay = WEEKDAYS.map((day) => ({
    day,
    count: input.schedule.filter((item) => item.weekday === day).length,
  }));

  return {
    generatedAt: formatLongDate(now),
    headline: summary.line,
    sections: [
      {
        title: 'Program',
        lines: [
          `Toplam ${input.schedule.length} ders slotu`,
          ...byDay.map((row) => `${row.day}: ${row.count} ders`),
          freeToday.length
            ? `Bugün ${freeToday.length} boş zaman dilimi (${freeToday
                .slice(0, 2)
                .map((s) => `${s.startTime}–${s.endTime}`)
                .join(', ')})`
            : 'Bugün boş saat hesabı yok',
        ],
      },
      {
        title: 'Hatırlatmalar',
        lines: [
          `${summary.openReminders} açık hatırlatma`,
          `${openExams.length} yaklaşan sınav`,
          `${openTasks.length} yaklaşan ödev`,
          ...openExams.slice(0, 3).map((item) => `• ${item.title}`),
        ],
      },
      {
        title: 'Akademik',
        lines: [
          summary.gpaLabel ? `Dönem ortalaması: ${summary.gpaLabel}` : 'Dönem ortalaması hesaplanmadı',
          ...(input.overallGpa === null ? [] : [`Genel ortalama: ${formatGpa(input.overallGpa)}`]),
          `Aktif dönem: ${input.termName}`,
          `${input.notes.length} not kaydı`,
          summary.attendanceWarnings > 0
            ? `${summary.attendanceWarnings} derste devamsızlık uyarısı`
            : 'Devamsızlık uyarısı yok',
        ],
      },
    ],
  };
}
