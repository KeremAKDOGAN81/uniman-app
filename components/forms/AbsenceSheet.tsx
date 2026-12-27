import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Sheet, useSaving, type SheetHandle } from '@/components/Sheet';
import { ChipRow, Labelled, PrimaryButton, SoftButton } from '@/components/ui';
import { useCourse } from '@/hooks/useTermData';
import { formatMissedDay, recentDateInputs } from '@/lib/dates';
import { recordAbsence } from '@/lib/recordAbsence';
import { useAppStore } from '@/store/useAppStore';

/** Devamsızlık yazılacak dersin numarasıyla açılır. */
export function AbsenceSheet({ sheet }: { sheet: SheetHandle<number> }) {
  const course = useCourse(sheet.value);
  return (
    <Sheet sheet={sheet} title={course?.name ?? ''}>
      {course ? <AbsenceForm courseId={course.id} close={sheet.close} /> : null}
    </Sheet>
  );
}

function AbsenceForm({ courseId, close }: { courseId: number; close: SheetHandle<number>['close'] }) {
  const absences = useAppStore((state) => state.absences);
  const days = useMemo(() => {
    const missed = new Set(absences.filter((item) => item.courseId === courseId).map((item) => item.missedOn));
    return recentDateInputs().map((value) => ({
      key: value,
      label: formatMissedDay(value),
      disabled: missed.has(value),
    }));
  }, [absences, courseId]);
  const [date, setDate] = useState(() => days.find((day) => !day.disabled)?.key ?? days[0].key);

  const run = useSaving();
  const save = (value: string | null) =>
    run(async () => {
      if (await recordAbsence(courseId, value)) close();
    });

  return (
    <>
      <Labelled label="Hangi gün gelmedin?">
        <ChipRow options={days} value={date} onChange={setDate} />
      </Labelled>
      <PrimaryButton label="Devamsızlığı yaz" onPress={() => save(date)} />
      <View style={{ alignItems: 'center' }}>
        <SoftButton label="Günü belli değil, 1 ekle" onPress={() => save(null)} />
      </View>
    </>
  );
}
