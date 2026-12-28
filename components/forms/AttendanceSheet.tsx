import { useState } from 'react';
import { Text, View } from 'react-native';

import { CourseField } from '@/components/forms/CourseField';
import { SaveButton, Sheet, type SheetHandle } from '@/components/Sheet';
import { Field, useColors } from '@/components/ui';
import { type } from '@/constants/typography';
import { useCourse } from '@/hooks/useTermData';
import { ask } from '@/lib/ask';
import { readAbsenceRight, weeklyLoad } from '@/lib/attendance';
import { chosenCourse, NO_COURSE, offerRepeat, resolveCourse, type CourseChoice } from '@/lib/courseChoice';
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

const loadOf = (courseId: number | undefined) =>
  weeklyLoad(useAppStore.getState().slots.filter((slot) => slot.courseId === courseId));

function AttendanceForm({ course, close }: { course?: Course; close: SheetHandle<AttendanceDraft>['close'] }) {
  const c = useColors();
  const activeTermId = useAppStore((state) => state.activeTermId);
  const updateCourse = useAppStore((state) => state.updateCourse);
  const calc = useAppStore((state) => state.calc);
  const setCalc = useAppStore((state) => state.setCalc);
  const toast = useToast((state) => state.show);
  const [choice, setChoice] = useState<CourseChoice>(course ? { courseId: course.id, name: course.name } : NO_COURSE);
  const [weeks, setWeeks] = useState(String(calc.weeks));
  const [attendance, setAttendance] = useState(String(calc.attendance));
  // Elle yazılmadıysa null; o zaman saat programdan, hak hesaptan gelir ve ders değişince değişir.
  const [ownHours, setOwnHours] = useState<string | null>(null);
  const [ownLimit, setOwnLimit] = useState(course?.absenceLimit ? String(course.absenceLimit) : null);
  const [tracked] = useState(course !== undefined && course.absenceLimit !== null);

  const load = loadOf(chosenCourse(choice)?.id);
  const hours = ownHours ?? String(load?.hours ?? '');
  const right = readAbsenceRight({ weeks, hours, attendance }, load);
  const limit = ownLimit ?? String(right?.days ?? 4);

  /** Hesabın sayılarından biri değişince hak yeniden hesaplanır; sayı yarım yazılmışken eskisi durur. */
  const change = (part: Partial<{ weeks: string; hours: string; attendance: string }>) => {
    if (part.weeks !== undefined) setWeeks(part.weeks);
    if (part.hours !== undefined) setOwnHours(part.hours);
    if (part.attendance !== undefined) setAttendance(part.attendance);
    setOwnLimit(readAbsenceRight({ weeks, hours, attendance, ...part }, load) ? null : limit);
  };

  const save = async () => {
    const max = parseNumber(limit);
    if (choice.courseId === null && !choice.name.trim()) {
      ask('Ders adı boş', 'Dersin adını yaz.');
      return;
    }
    if (max === null || max <= 0 || !Number.isInteger(max)) {
      ask('Hak sayısı geçersiz', 'Devamsızlık hakkına en az 1 olan bir tam sayı yaz.');
      return;
    }
    const { courseId, repeats } = await resolveCourse(choice);
    if (courseId === null) return;
    await updateCourse(courseId, { absenceLimit: max });
    // Okulun kuralı sonraki derste yeniden yazılmasın.
    if (right) await setCalc({ weeks: right.weeks, attendance: right.attendance });
    toast(tracked ? 'Devamsızlık hakkı güncellendi' : 'Ders takibe alındı');
    close(() => offerRepeat(courseId, repeats));
  };

  return (
    <>
      {course ? null : <CourseField value={choice} onChange={setChoice} termId={activeTermId} />}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Field
            label="Hafta"
            value={weeks}
            onChangeText={(text) => change({ weeks: text })}
            keyboardType="number-pad"
            placeholder="14"
          />
        </View>
        <View style={{ flex: 1 }}>
          <Field
            label="Haftada saat"
            value={hours}
            onChangeText={(text) => change({ hours: text })}
            keyboardType="number-pad"
            placeholder="3"
          />
        </View>
        <View style={{ flex: 1 }}>
          <Field
            label="Devam %"
            accessibilityLabel="Devam zorunluluğu yüzdesi"
            value={attendance}
            onChangeText={(text) => change({ attendance: text })}
            keyboardType="number-pad"
            placeholder="70"
          />
        </View>
      </View>
      <Text style={[type.body, { color: c.muted }]}>
        {right
          ? `Devam zorunluluğu %${right.attendance} ise ${right.total} saatin en çok ${right.missable} saatini kaçırabilirsin. Bu ${right.days > 0 ? `${right.days} güne yetiyor` : 'bir güne yetmiyor'}.`
          : 'Haftalık ders saatini yazınca hakkın hesaplanır.'}
      </Text>
      <Field
        label="Devamsızlık hakkı (gün)"
        value={limit}
        onChangeText={setOwnLimit}
        keyboardType="number-pad"
        placeholder="4"
      />
      <SaveButton label={tracked ? 'Değişiklikleri kaydet' : 'Takibe al'} onSave={save} />
    </>
  );
}
