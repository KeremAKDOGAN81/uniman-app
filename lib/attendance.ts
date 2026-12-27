import type { Absence, Course } from '@/lib/types';

/** Hakkının dörtte üçünü kullanmış dersler; hakkı girilmeyen ders sayılmaz. */
export function nearAbsenceLimit(courses: Course[], absences: Absence[]): Course[] {
  return courses.filter(({ id, absenceLimit }) => {
    if (!absenceLimit) return false;
    return absences.filter((item) => item.courseId === id).length / absenceLimit >= 0.75;
  });
}

/** Kalan devamsızlık hakkı; hak girilmediyse limit null. */
export function absenceStatus(limit: number | null, used: number): string {
  if (limit === null) return 'Hak girilmedi';
  const left = limit - used;
  if (left > 0) return `${left} hak kaldı`;
  return left === 0 ? 'Hakkın doldu' : `Hakkını ${-left} aştın`;
}
