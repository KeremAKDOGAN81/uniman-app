import { useState } from 'react';
import { View } from 'react-native';

import { SaveButton, Sheet, type SheetHandle } from '@/components/Sheet';
import { Field } from '@/components/ui';
import { ask } from '@/lib/ask';
import { formatTurkishDay, parseTurkishDay, typeTurkishDay } from '@/lib/dates';
import { useToast } from '@/lib/toast';
import type { Holiday } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

/** Kullanıcının tatili; kayıt verilmezse yenisi eklenir. */
export function HolidaySheet({ sheet }: { sheet: SheetHandle<Holiday> }) {
  return (
    <Sheet sheet={sheet} title={sheet.value ? 'Tatili düzenle' : 'Tatil ekle'}>
      <HolidayForm item={sheet.value} close={sheet.close} />
    </Sheet>
  );
}

function HolidayForm({ item, close }: { item: Holiday | null; close: SheetHandle<Holiday>['close'] }) {
  const addHoliday = useAppStore((state) => state.addHoliday);
  const updateHoliday = useAppStore((state) => state.updateHoliday);
  const [name, setName] = useState(item?.name ?? '');
  const [start, setStart] = useState(item ? formatTurkishDay(item.startsOn) : '');
  const [end, setEnd] = useState(item && item.endsOn !== item.startsOn ? formatTurkishDay(item.endsOn) : '');

  const save = async () => {
    const trimmed = name.trim();
    const startsOn = parseTurkishDay(start);
    const endsOn = end ? parseTurkishDay(end) : startsOn;
    if (!trimmed) {
      ask('Tatilin adı boş', 'Örneğin Ara tatil yaz.');
      return;
    }
    if (!startsOn || !endsOn) {
      ask('Tarih anlaşılmadı', 'Günü 16.11.2026 biçiminde yaz.');
      return;
    }
    if (endsOn < startsOn) {
      ask('Tarihler uyuşmuyor', 'Son gün ilk günden önce olamaz.');
      return;
    }
    const input = { name: trimmed, startsOn, endsOn };
    if (item) await updateHoliday(item.id, input);
    else await addHoliday(input);
    useToast.getState().show(item ? 'Tatil güncellendi' : 'Tatil eklendi');
    close();
  };

  return (
    <>
      <Field label="Tatilin adı" value={name} onChangeText={setName} placeholder="Ara tatil" />
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Field
            label="İlk gün"
            value={start}
            onChangeText={(text) => setStart(typeTurkishDay(text))}
            keyboardType="number-pad"
            placeholder="16.11.2026"
          />
        </View>
        <View style={{ flex: 1 }}>
          <Field
            label="Son gün (tek günse boş)"
            value={end}
            onChangeText={(text) => setEnd(typeTurkishDay(text))}
            keyboardType="number-pad"
            placeholder="20.11.2026"
          />
        </View>
      </View>
      <SaveButton label={item ? 'Değişiklikleri kaydet' : 'Tatili ekle'} onSave={save} />
    </>
  );
}
