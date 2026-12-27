import type {
  AttendanceItem,
  Course,
  ExamTarget,
  Reminder,
  ReminderLeadHours,
  ScheduleItem,
  ThemeName,
  UserProfile,
} from '@/lib/types';
import { parseMissedDates } from '@/lib/attendance';
import type { LetterScaleId } from '@/lib/gpa';
import { isLetterScaleId } from '@/lib/gpa';
import type { BackupNote } from '@/lib/noteImages';

export const BACKUP_VERSION = 1;

export type UniManBackup = {
  version: number;
  exportedAt: string;
  theme: ThemeName;
  profile?: UserProfile | null;
  activeSemester?: string;
  morningSummaryEnabled?: boolean;
  letterScale?: LetterScaleId;
  courses: Course[];
  schedule: ScheduleItem[];
  reminders: Reminder[];
  examTargets: ExamTarget[];
  attendance: AttendanceItem[];
  notes: BackupNote[];
};

function normalizeLeadHours(value: unknown): ReminderLeadHours {
  if (value === 1 || value === 24) return value;
  return 0;
}

export function stringifyBackup(data: Omit<UniManBackup, 'version' | 'exportedAt'>): string {
  const payload: UniManBackup = {
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    ...data,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseBackup(raw: string): UniManBackup {
  const parsed = JSON.parse(raw) as UniManBackup;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Geçersiz yedek');
  }
  if (!Array.isArray(parsed.courses) || !Array.isArray(parsed.schedule)) {
    throw new Error('Yedekte ders veya program yok');
  }
  return {
    version: BACKUP_VERSION,
    exportedAt: parsed.exportedAt ?? new Date().toISOString(),
    theme: parsed.theme === 'dark' ? 'dark' : 'light',
    profile: parsed.profile ?? null,
    activeSemester: typeof parsed.activeSemester === 'string' ? parsed.activeSemester : undefined,
    morningSummaryEnabled:
      typeof parsed.morningSummaryEnabled === 'boolean' ? parsed.morningSummaryEnabled : undefined,
    letterScale:
      typeof parsed.letterScale === 'string' && isLetterScaleId(parsed.letterScale)
        ? parsed.letterScale
        : undefined,
    courses: parsed.courses,
    schedule: parsed.schedule,
    reminders: (parsed.reminders ?? []).map((item) => ({
      ...item,
      leadHours: normalizeLeadHours((item as Reminder).leadHours),
      courseName: typeof item.courseName === 'string' ? item.courseName : '',
    })),
    examTargets: parsed.examTargets ?? [],
    attendance: (parsed.attendance ?? []).map((item) => ({
      ...item,
      missedDates: parseMissedDates(item.missedDates),
    })),
    notes: parsed.notes ?? [],
  };
}
