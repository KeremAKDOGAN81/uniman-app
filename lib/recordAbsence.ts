import { ask } from '@/lib/ask';
import { absenceStatus } from '@/lib/attendance';
import { formatMissedDay } from '@/lib/dates';
import { hapticSuccess } from '@/lib/haptics';
import { useToast } from '@/lib/toast';
import { useAppStore } from '@/store/useAppStore';

/** Derse bir devamsızlık yazar, hak dolmuş olsa da; `date` null ise tarihsiz. Yazılmadıysa `false` döner. */
export async function recordAbsence(courseId: number, date: string | null): Promise<boolean> {
  if ((await useAppStore.getState().addAbsence(courseId, date)) === 'duplicate') {
    ask('Zaten kayıtlı', 'Bu gün için devamsızlık daha önce yazılmış.');
    return false;
  }
  const { courses, absences } = useAppStore.getState();
  const limit = courses.find((course) => course.id === courseId)?.absenceLimit ?? null;
  const used = absences.filter((item) => item.courseId === courseId).length;
  hapticSuccess();
  const written = date ? `${formatMissedDay(date)} yazıldı` : 'Devamsızlık yazıldı';
  useToast.getState().show(limit === null ? written : `${written}. ${absenceStatus(limit, used)}`);
  return true;
}
