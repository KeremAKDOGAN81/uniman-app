import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Sheet, useSaving, type SheetHandle } from '@/components/Sheet';
import { ChipRow, Labelled, PrimaryButton, SoftButton } from '@/components/ui';
import { useCourse, useSchedule } from '@/hooks/useTermData';
import { daysHeld } from '@/lib/attendance';
import { calendarOf } from '@/lib/calendar';
import { formatMissedDay, recentDateInputs } from '@/lib/dates';
import { recordAbsence } from '@/lib/recordAbsence';
import type { Course } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

/** Devamsızlık yazılacak dersin numarasıyla açılır. */
export function AbsenceSheet({ sheet }: { sheet: SheetHandle<number> }) {
  const course = useCourse(sheet.value);
  return (
    <Sheet sheet={sheet} title={course?.name ?? ''}>
      {course ? <AbsenceForm course={course} close={sheet.close} /> : null}
    </Sheet>
  );
}

function AbsenceForm({ course: { id: courseId, termId }, close }: { course: Course; close: SheetHandle<number>['close'] }) {
  const absences = useAppStore((state) => state.absences);
  const terms = useAppStore((state) => state.terms);
  const holidays = useAppStore((state) => state.holidays);
  const schedule = useSchedule(termId);
  const held = useMemo(
    () =>
      daysHeld(
        schedule.filter((item) => item.courseId === courseId),
        calendarOf(terms, termId, holidays)
      ),
    [schedule, terms, holidays, courseId, termId]
  );
  const missed = useMemo(
    () => new Set(absences.filter((item) => item.courseId === courseId).map((item) => item.missedOn)),
    [absences, courseId]
  );
  // Önce yalnızca dersin günleri; telafi gibi başka bir gün için, ya da hepsi yazılmışsa, bütün günler açılır.
  const [everyDay, setEveryDay] = useState(() => held.every((day) => missed.has(day)));
  const days = useMemo(
    () =>
      (everyDay ? recentDateInputs() : held).map((value) => ({
        key: value,
        label: formatMissedDay(value),
        disabled: missed.has(value),
      })),
    [everyDay, held, missed]
  );
  const [date, setDate] = useState(() => days.find((day) => !day.disabled)?.key ?? days[0].key);

  const run = useSaving();
  const save = (value: string | null) =>
    run(async () => {
      if (await recordAbsence(courseId, value)) close();
    });

  return (
    <>
      <Labelled label="Hangi gün gelmedin?">
        <ChipRow key={String(everyDay)} options={days} value={date} onChange={setDate} />
      </Labelled>
      <PrimaryButton label="Devamsızlığı yaz" onPress={() => save(date)} />
      <View style={styles.others}>
        {everyDay ? null : <SoftButton label="Başka bir gün" onPress={() => setEveryDay(true)} />}
        <SoftButton label="Günü belli değil, 1 ekle" onPress={() => save(null)} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  others: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
});
