import { useMemo } from 'react';

import { scheduleOf } from '@/lib/termScope';
import type { Course, ScheduleItem, Term } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

export function useActiveTerm(): Term | undefined {
  return useAppStore((state) => state.terms.find((term) => term.id === state.activeTermId));
}

/** Dönemin dersleri; dönem verilmezse etkin dönemin. */
export function useTermCourses(termId?: number): Course[] {
  const courses = useAppStore((state) => state.courses);
  const activeTermId = useAppStore((state) => state.activeTermId);
  const wanted = termId ?? activeTermId;
  return useMemo(() => courses.filter((course) => course.termId === wanted), [courses, wanted]);
}

/** Dönemin programı, ders adlarıyla; dönem verilmezse etkin dönemin. */
export function useSchedule(termId?: number): ScheduleItem[] {
  const slots = useAppStore((state) => state.slots);
  const courses = useAppStore((state) => state.courses);
  const activeTermId = useAppStore((state) => state.activeTermId);
  const wanted = termId ?? activeTermId;
  return useMemo(() => scheduleOf(slots, courses, wanted), [slots, courses, wanted]);
}

export function useCourse(id: number | null | undefined): Course | undefined {
  return useAppStore((state) => state.courses.find((course) => course.id === id));
}
