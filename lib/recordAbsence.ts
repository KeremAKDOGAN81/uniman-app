import { ask } from '@/lib/ask';
import { normalizeCourseName } from '@/lib/courseColor';
import { formatMissedDay } from '@/lib/dates';
import { hapticSuccess } from '@/lib/haptics';
import { useToast } from '@/lib/toast';
import type { AttendanceItem } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

function attendanceFor(courseName: string): AttendanceItem | undefined {
  const key = normalizeCourseName(courseName);
  return useAppStore.getState().attendance.find((item) => normalizeCourseName(item.name) === key);
}

/** Derse bir devamsızlık yazar; ders henüz takipte değilse önce takibe alır. Yazılmadıysa `false` döner. */
export async function recordAbsence(courseName: string, date?: string): Promise<boolean> {
  const { ensureAttendanceForCourse, recordAttendanceAbsence, bumpAttendance } = useAppStore.getState();
  await ensureAttendanceForCourse(courseName);
  const row = attendanceFor(courseName);
  if (!row) return false;
  if (row.used >= row.limit) {
    ask('Hakkın doldu', `${row.name} için ${row.limit} devamsızlık hakkının hepsi kullanıldı.`);
    return false;
  }
  if (date) {
    const result = await recordAttendanceAbsence(row.id, date);
    if (result === 'duplicate') {
      ask('Zaten kayıtlı', 'Bu gün için devamsızlık daha önce yazılmış.');
    }
    if (result !== 'ok') return false;
  } else {
    await bumpAttendance(row.id, 1);
  }
  hapticSuccess();
  const left = row.limit - row.used - 1;
  useToast
    .getState()
    .show(`${date ? `${formatMissedDay(date)} yazıldı` : 'Devamsızlık yazıldı'}, ${left} hak kaldı`);
  return true;
}
