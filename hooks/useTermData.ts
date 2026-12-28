import { useMemo } from 'react';

import { calendarOf, type Calendar } from '@/lib/calendar';
import { overallGpa, targetPlan, type TargetPlan } from '@/lib/overallGpa';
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

/** Etkin dönemin tarihleri ve tatiller. */
export function useCalendar(): Calendar {
  const terms = useAppStore((state) => state.terms);
  const activeTermId = useAppStore((state) => state.activeTermId);
  const holidays = useAppStore((state) => state.holidays);
  return useMemo(() => calendarOf(terms, activeTermId, holidays), [terms, activeTermId, holidays]);
}

/** Bütün dönemlerin ortalaması; sayılacak not yoksa null. */
export function useOverallGpa(): ReturnType<typeof overallGpa> {
  const courses = useAppStore((state) => state.courses);
  const terms = useAppStore((state) => state.terms);
  const calc = useAppStore((state) => state.calc);
  return useMemo(() => overallGpa(courses, terms, calc), [courses, terms, calc]);
}

/** Hedef için etkin dönemde gerekenler; hedef yoksa null. */
export function useTargetPlan(): TargetPlan | null {
  const courses = useAppStore((state) => state.courses);
  const terms = useAppStore((state) => state.terms);
  const activeTermId = useAppStore((state) => state.activeTermId);
  const calc = useAppStore((state) => state.calc);
  return useMemo(() => targetPlan(courses, terms, activeTermId, calc), [courses, terms, activeTermId, calc]);
}

export function useCourse(id: number | null | undefined): Course | undefined {
  return useAppStore((state) => state.courses.find((course) => course.id === id));
}
