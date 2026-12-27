import { ask } from '@/lib/ask';
import { normalizeCourseName } from '@/lib/courseName';
import { earlierCourse } from '@/lib/termScope';
import type { Course } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

/** Formdaki ders: listeden seçildiyse numarası, yazıldıysa yalnızca adı. */
export type CourseChoice = { courseId: number | null; name: string };

export const NO_COURSE: CourseChoice = { courseId: null, name: '' };

/** Seçilen ya da adı etkin dönemdeki bir dersle aynı yazılan ders. */
export function chosenCourse({ courseId, name }: CourseChoice): Course | undefined {
  const { courses, activeTermId } = useAppStore.getState();
  if (courseId !== null) return courses.find((course) => course.id === courseId);
  const key = normalizeCourseName(name);
  return courses.find((course) => course.termId === activeTermId && normalizeCourseName(course.name) === key);
}

/**
 * Dersin numarası; yazılan ad etkin dönemde yoksa ders açılır. Ad boşsa null.
 * `repeats`: yeni açılan dersin tekrarı olabileceği eski ders.
 */
export async function resolveCourse(
  choice: CourseChoice
): Promise<{ courseId: number | null; repeats: Course | null }> {
  if (choice.courseId === null && !choice.name.trim()) return { courseId: null, repeats: null };
  const existing = chosenCourse(choice);
  if (existing) return { courseId: existing.id, repeats: null };
  const course = await useAppStore.getState().ensureCourse(choice.name);
  const { courses, terms } = useAppStore.getState();
  return { courseId: course.id, repeats: earlierCourse(course, courses, terms) };
}

/** Yeni açılan ders eski bir dönemde de varsa ikisini bağlamayı önerir. */
export function offerRepeat(courseId: number | null, repeats: Course | null): void {
  if (courseId === null || !repeats) return;
  const { terms, updateCourse } = useAppStore.getState();
  const term = terms.find((item) => item.id === repeats.termId);
  ask(
    'Bu dersi tekrar mı alıyorsun?',
    `${repeats.name}, ${term?.name} döneminde de var. Bağlarsan ikisi aynı dersin tekrarı sayılır.`,
    [
      { text: 'Hayır', style: 'cancel' },
      { text: 'Evet, tekrar', onPress: () => void updateCourse(courseId, { repeatsId: repeats.id }) },
    ]
  );
}
