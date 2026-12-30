import { ask } from '@/lib/ask';
import { normalizeCourseName } from '@/lib/courseName';
import { earlierCourse } from '@/lib/termScope';
import type { Course, CourseRef } from '@/lib/types';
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

/** Kaydedilecek ders; yazılan ad etkin dönemde yoksa ders kayıtla birlikte açılır. Ad boşsa null. */
export function courseToSave(choice: CourseChoice): CourseRef | null {
  return chosenCourse(choice)?.id ?? (choice.name.trim() || null);
}

/** Kayıtla birlikte açılan ders; ders zaten varsa ya da seçilmediyse yoktur. */
export function openedCourse(saved: CourseRef | null): Course | undefined {
  return typeof saved === 'string' ? chosenCourse({ courseId: null, name: saved }) : undefined;
}

/** Yeni açılan ders eski bir dönemde de varsa ikisini bağlamayı önerir. */
export function offerRepeat(opened: Course | undefined): void {
  const { courses, terms, updateCourse } = useAppStore.getState();
  const repeats = opened && earlierCourse(opened, courses, terms);
  if (!repeats) return;
  const term = terms.find((item) => item.id === repeats.termId);
  ask(
    'Bu dersi tekrar mı alıyorsun?',
    `${repeats.name}, ${term?.name} döneminde de var. Bağlarsan ikisi aynı dersin tekrarı sayılır.`,
    [
      { text: 'Hayır', style: 'cancel' },
      { text: 'Evet, tekrar', onPress: () => void updateCourse(opened.id, { repeatsId: repeats.id }) },
    ]
  );
}
