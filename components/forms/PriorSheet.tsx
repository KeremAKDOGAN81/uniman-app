import { useState } from 'react';
import { Text, View } from 'react-native';

import { SaveButton, Sheet, type SheetHandle } from '@/components/Sheet';
import { Field, useColors } from '@/components/ui';
import { type } from '@/constants/typography';
import { ask } from '@/lib/ask';
import { isGpa } from '@/lib/calcSettings';
import { formatGpa } from '@/lib/gpa';
import { parseNumber } from '@/lib/parseNumber';
import { useToast } from '@/lib/toast';
import { useAppStore } from '@/store/useAppStore';

/** Uygulamada kaydı olmayan eski derslerin ortalaması ve AKTS toplamı. */
export function PriorSheet({ sheet }: { sheet: SheetHandle<never> }) {
  return (
    <Sheet sheet={sheet} title="Önceki ortalaman">
      <PriorForm close={sheet.close} />
    </Sheet>
  );
}

function PriorForm({ close }: { close: SheetHandle<never>['close'] }) {
  const c = useColors();
  const prior = useAppStore((state) => state.calc.prior);
  const setCalc = useAppStore((state) => state.setCalc);
  const [gpaText, setGpaText] = useState(prior ? formatGpa(prior.gpa) : '');
  const [creditsText, setCreditsText] = useState(prior ? String(prior.credits) : '');

  const save = async () => {
    const gpa = parseNumber(gpaText);
    const credits = parseNumber(creditsText);
    if (!isGpa(gpa)) {
      ask('Ortalama geçersiz', "Ortalaman 4'lük sistemde, 0 ile 4 arasında olmalı.");
      return;
    }
    if (credits === null || credits <= 0) {
      ask('AKTS eksik', "AKTS toplamı 0'dan büyük bir sayı olmalı.");
      return;
    }
    await setCalc({ prior: { gpa, credits } });
    useToast.getState().show('Önceki ortalaman kaydedildi');
    close();
  };

  return (
    <>
      <Text style={[type.body, { color: c.muted }]}>
        Transkriptindeki genel ortalama ve AKTS toplamı. Uygulamaya eklediğin dönemleri buna katma, onlar ayrıca sayılıyor.
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Field
            label="Genel ortalama"
            value={gpaText}
            onChangeText={setGpaText}
            keyboardType="decimal-pad"
            placeholder="2.85"
          />
        </View>
        <View style={{ flex: 1 }}>
          <Field
            label="AKTS toplamı"
            value={creditsText}
            onChangeText={setCreditsText}
            keyboardType="decimal-pad"
            placeholder="90"
          />
        </View>
      </View>
      <SaveButton label="Ortalamayı kaydet" onSave={save} />
    </>
  );
}
