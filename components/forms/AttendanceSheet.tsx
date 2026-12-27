import { useState } from 'react';

import { CourseField } from '@/components/forms/CourseField';
import { Sheet, type SheetHandle } from '@/components/Sheet';
import { Field, PrimaryButton } from '@/components/ui';
import { ask } from '@/lib/ask';
import { offerCourseRename } from '@/lib/offerCourseRename';
import { parseNumber } from '@/lib/parseNumber';
import { useToast } from '@/lib/toast';
import type { AttendanceItem } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

export type AttendanceDraft = { item?: AttendanceItem };

export function AttendanceSheet({ sheet }: { sheet: SheetHandle<AttendanceDraft> }) {
  return (
    <Sheet sheet={sheet} title={sheet.value?.item ? 'Devamsızlığı düzenle' : 'Dersi takibe al'}>
      <AttendanceForm item={sheet.value?.item} close={sheet.close} />
    </Sheet>
  );
}

function AttendanceForm({ item, close }: { item?: AttendanceItem; close: SheetHandle<AttendanceDraft>['close'] }) {
  const addAttendance = useAppStore((state) => state.addAttendance);
  const updateAttendance = useAppStore((state) => state.updateAttendance);
  const toast = useToast((state) => state.show);
  const [name, setName] = useState(item?.name ?? '');
  const [limit, setLimit] = useState(String(item?.limit ?? 4));

  const save = async () => {
    const trimmed = name.trim();
    const max = parseNumber(limit);
    if (!trimmed) {
      ask('Ders adı boş', 'Dersin adını yaz.');
      return;
    }
    if (max === null || max <= 0 || !Number.isInteger(max)) {
      ask('Hak sayısı geçersiz', 'En az 1 olan bir tam sayı yaz.');
      return;
    }
    if (item && max < item.used) {
      ask('Hak sayısı az', `Bu derste ${item.used} devamsızlık yazılı. Önce fazla olanları sil.`);
      return;
    }
    if (item) await updateAttendance(item.id, { name: trimmed, limit: max });
    else await addAttendance({ name: trimmed, limit: max });
    toast(item ? 'Devamsızlık güncellendi' : 'Ders takibe alındı');
    close(() => {
      if (item) offerCourseRename(item.name, trimmed);
    });
  };

  return (
    <>
      <CourseField value={name} onChange={setName} />
      <Field label="Devamsızlık hakkı" value={limit} onChangeText={setLimit} keyboardType="number-pad" placeholder="4" />
      <PrimaryButton label={item ? 'Değişiklikleri kaydet' : 'Takibe al'} onPress={() => void save()} />
    </>
  );
}
