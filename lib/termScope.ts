import { normalizeCourseName } from '@/lib/courseName';
import { isUpcoming } from '@/lib/dates';
import type { AppData, ClassSlot, Course, Note, Reminder, ScheduleItem, Term } from '@/lib/types';

/** Dönemin program satırları, ders adlarıyla. */
export function scheduleOf(slots: ClassSlot[], courses: Course[], termId: number): ScheduleItem[] {
  const names = new Map(courses.filter((course) => course.termId === termId).map((course) => [course.id, course.name]));
  return slots.flatMap((slot) => {
    const title = names.get(slot.courseId);
    return title === undefined ? [] : [{ ...slot, title }];
  });
}

/** Derse bağlı olmayan ya da bu dönemin dersine bağlı kayıt mı? */
function inTermOrLoose(courses: Course[], termId: number) {
  const ids = new Set(courses.filter((course) => course.termId === termId).map((course) => course.id));
  return ({ courseId }: { courseId: number | null }) => courseId === null || ids.has(courseId);
}

/** Zamanı gelmemişler her dönemden; tamamlanan ve geçmişler yalnızca etkin dönemden ve derssizlerden. */
export function visibleReminders(
  reminders: Reminder[],
  courses: Course[],
  activeTermId: number,
  now: Date
): Reminder[] {
  const isHere = inTermOrLoose(courses, activeTermId);
  return reminders.filter((item) => (!item.done && isUpcoming(item.dueAt, now)) || isHere(item));
}

/** Arama boşken etkin dönemin notları ve derssizler; aramada bütün dönemler. */
export function visibleNotes(notes: Note[], courses: Course[], activeTermId: number, query: string): Note[] {
  const wanted = query.trim().toLocaleLowerCase('tr');
  if (!wanted) return notes.filter(inTermOrLoose(courses, activeTermId));
  const names = new Map(courses.map((course) => [course.id, course.name]));
  return notes.filter((note) => {
    const name = note.courseId === null ? '' : (names.get(note.courseId) ?? '');
    return [note.title, note.body, name].some((text) => text.toLocaleLowerCase('tr').includes(wanted));
  });
}

/** Ders adı; ders arşivdeyse dönemiyle birlikte: "Fizik, 2025-2026 Güz". */
export function courseLabel(
  courseId: number | null,
  courses: Course[],
  terms: Term[],
  activeTermId: number
): string {
  const course = courses.find((item) => item.id === courseId);
  if (!course) return '';
  if (course.termId === activeTermId) return course.name;
  const term = terms.find((item) => item.id === course.termId);
  return term ? `${course.name}, ${term.name}` : course.name;
}

/** Aynı adı taşıyan, daha eski dönemdeki en yeni ders. */
export function earlierCourse(course: Course, courses: Course[], terms: Term[]): Course | null {
  const position = new Map(terms.map((term) => [term.id, term.position]));
  const at = (item: Course) => position.get(item.termId) ?? 0;
  const key = normalizeCourseName(course.name);
  const [latest] = courses
    .filter((item) => normalizeCourseName(item.name) === key && at(item) < at(course))
    .sort((a, b) => at(b) - at(a));
  return latest ?? null;
}

/** Silinecekler: "2 program saati, 1 not ve 1 sınav". Hiçbir şey yoksa "". */
export function describeContents(courseIds: number[], data: AppData): string {
  const ids = new Set(courseIds);
  const count = (rows: { courseId: number | null }[]) =>
    rows.filter((row) => row.courseId !== null && ids.has(row.courseId)).length;
  const parts = [
    [count(data.slots), 'program saati'],
    [count(data.notes), 'not'],
    [count(data.reminders.filter((item) => item.kind === 'sinav')), 'sınav'],
    [count(data.reminders.filter((item) => item.kind === 'odev')), 'ödev'],
    [count(data.absences), 'devamsızlık'],
    [count(data.finalPlans), 'final hesabı'],
    [data.courses.filter((course) => ids.has(course.id) && course.letter).length, 'harf notu'],
  ]
    .filter(([total]) => total)
    .map(([total, label]) => `${total} ${label}`);
  if (parts.length < 2) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} ve ${parts[parts.length - 1]}`;
}
