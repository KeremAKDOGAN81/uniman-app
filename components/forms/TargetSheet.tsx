import { useState } from 'react';

import { SaveButton, Sheet, type SheetHandle } from '@/components/Sheet';
import { Field } from '@/components/ui';
import { ask } from '@/lib/ask';
import { isGpa } from '@/lib/calcSettings';
import { formatGpa } from '@/lib/gpa';
import { parseNumber } from '@/lib/parseNumber';
import { useToast } from '@/lib/toast';
import { useAppStore } from '@/store/useAppStore';

/** Hedeflenen genel ortalama. */
export function TargetSheet({ sheet }: { sheet: SheetHandle<never> }) {
  return (
    <Sheet sheet={sheet} title="Hedefin">
      <TargetForm close={sheet.close} />
    </Sheet>
  );
}

function TargetForm({ close }: { close: SheetHandle<never>['close'] }) {
  const target = useAppStore((state) => state.calc.target);
  const setCalc = useAppStore((state) => state.setCalc);
  const [text, setText] = useState(target === null ? '' : formatGpa(target));

  const save = async () => {
    const value = parseNumber(text);
    if (!isGpa(value) || value === 0) {
      ask('Hedef geçersiz', "Hedefin 4'lük sistemde, 0 ile 4 arasında olmalı.");
      return;
    }
    await setCalc({ target: value });
    useToast.getState().show('Hedefin kaydedildi');
    close();
  };

  return (
    <>
      <Field
        label="Hedeflediğin genel ortalama"
        value={text}
        onChangeText={setText}
        keyboardType="decimal-pad"
        placeholder="3.00"
      />
      <SaveButton label="Hedefi kaydet" onSave={save} />
    </>
  );
}
