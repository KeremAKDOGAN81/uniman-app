import { useMemo } from 'react';

import { collectCourseNames } from '@/lib/courseCatalog';
import { useAppStore } from '@/store/useAppStore';

/** Uygulamanın herhangi bir yerinde geçen ders adları, formlarda öneri olarak. */
export function useCourseNames(): string[] {
  const courses = useAppStore((state) => state.courses);
  const schedule = useAppStore((state) => state.schedule);
  const attendance = useAppStore((state) => state.attendance);
  const examTargets = useAppStore((state) => state.examTargets);
  const notes = useAppStore((state) => state.notes);
  const reminders = useAppStore((state) => state.reminders);
  return useMemo(
    () => collectCourseNames({ courses, schedule, attendance, examTargets, notes, reminders }),
    [courses, schedule, attendance, examTargets, notes, reminders]
  );
}
