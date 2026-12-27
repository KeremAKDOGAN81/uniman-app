import { useState } from 'react';

import { CourseField } from '@/components/forms/CourseField';
import { SaveButton, Sheet, type SheetHandle } from '@/components/Sheet';
import { Field } from '@/components/ui';
import { useCourse } from '@/hooks/useTermData';
import { ask } from '@/lib/ask';
import { NO_COURSE, offerRepeat, resolveCourse, type CourseChoice } from '@/lib/courseChoice';
import { parseNumber } from '@/lib/parseNumber';
import { useToast } from '@/lib/toast';
import type { Course } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

/** Dersin devamsızlık hakkı; ders verilmezse formda seçilir ya da yazılır. */
export type AttendanceDraft = { courseId?: number };

export function AttendanceSheet({ sheet }: { sheet: SheetHandle<AttendanceDraft> }) {
  const course = useCourse(sheet.value?.courseId);
  return (
    <Sheet sheet={sheet} title={course?.name ?? 'Dersi takibe al'}>
      <AttendanceForm course={course} close={sheet.close} />
    </Sheet>
  );
}

function AttendanceForm({ course, close }: { course?: Course; close: SheetHandle<AttendanceDraft>['close'] }) {
  const activeTermId = useAppStore((state) => state.activeTermId);
  const updateCourse = useAppStore((state) => state.updateCourse);
  const toast = useToast((state) => state.show);
  const [choice, setChoice] = useState<CourseChoice>(course ? { courseId: course.id, name: course.name } : NO_COURSE);
  const [limit, setLimit] = useState(String(course?.absenceLimit ?? 4));
  const [tracked] = useState(course !== undefined && course.absenceLimit !== null);

  const save = async () => {
    const max = parseNumber(limit);
    if (choice.courseId === null && !choice.name.trim()) {
      ask('Ders adı boş', 'Dersin adını yaz.');
      return;
    }
    if (max === null || max <= 0 || !Number.isInteger(max)) {
      ask('Hak sayısı geçersiz', 'En az 1 olan bir tam sayı yaz.');
      return;
    }
    const { courseId, repeats } = await resolveCourse(choice);
    if (courseId === null) return;
    await updateCourse(courseId, { absenceLimit: max });
    toast(tracked ? 'Devamsızlık hakkı güncellendi' : 'Ders takibe alındı');
    close(() => offerRepeat(courseId, repeats));
  };

  return (
    <>
      {course ? null : <CourseField value={choice} onChange={setChoice} termId={activeTermId} />}
      <Field label="Devamsızlık hakkı" value={limit} onChangeText={setLimit} keyboardType="number-pad" placeholder="4" />
      <SaveButton label={tracked ? 'Değişiklikleri kaydet' : 'Takibe al'} onSave={save} />
    </>
  );
}
