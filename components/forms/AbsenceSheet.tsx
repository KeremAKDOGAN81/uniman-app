import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Sheet, type SheetHandle } from '@/components/Sheet';
import { ChipRow, Labelled, PrimaryButton, SoftButton } from '@/components/ui';
import { normalizeCourseName } from '@/lib/courseColor';
import { formatMissedDay, recentDateInputs } from '@/lib/dates';
import { recordAbsence } from '@/lib/recordAbsence';
import { useAppStore } from '@/store/useAppStore';

/** Devamsızlık yazılacak dersin adıyla açılır. */
export function AbsenceSheet({ sheet }: { sheet: SheetHandle<string> }) {
  return (
    <Sheet sheet={sheet} title={sheet.value ?? ''}>
      {sheet.value ? <AbsenceForm courseName={sheet.value} close={sheet.close} /> : null}
    </Sheet>
  );
}

function AbsenceForm({ courseName, close }: { courseName: string; close: SheetHandle<string>['close'] }) {
  const attendance = useAppStore((state) => state.attendance);
  const days = useMemo(() => {
    const key = normalizeCourseName(courseName);
    const missed = attendance.find((item) => normalizeCourseName(item.name) === key)?.missedDates ?? [];
    return recentDateInputs().map((value) => ({
      key: value,
      label: formatMissedDay(value),
      disabled: missed.includes(value),
    }));
  }, [attendance, courseName]);
  const [date, setDate] = useState(() => days.find((day) => !day.disabled)?.key ?? days[0].key);

  const save = async (value?: string) => {
    if (await recordAbsence(courseName, value)) close();
  };

  return (
    <>
      <Labelled label="Hangi gün gelmedin?">
        <ChipRow options={days} value={date} onChange={setDate} />
      </Labelled>
      <PrimaryButton label="Devamsızlığı yaz" onPress={() => void save(date)} />
      <View style={{ alignItems: 'center' }}>
        <SoftButton label="Günü belli değil, 1 ekle" onPress={() => void save()} />
      </View>
    </>
  );
}
