import { useState } from 'react';
import { Text, View } from 'react-native';

import { SaveButton, Sheet, type SheetHandle } from '@/components/Sheet';
import { Field, useColors } from '@/components/ui';
import { type } from '@/constants/typography';
import { ask } from '@/lib/ask';
import { readScale, SCALE_LETTERS, scaleLimits } from '@/lib/gpa';
import { useToast } from '@/lib/toast';
import { useAppStore } from '@/store/useAppStore';

/** Kullanıcının kendi okulunun harf notu sınırları; kaydedince seçili olur. */
export function ScaleSheet({ sheet }: { sheet: SheetHandle<never> }) {
  return (
    <Sheet sheet={sheet} title="Okulunun sınırları">
      <ScaleForm close={sheet.close} />
    </Sheet>
  );
}

function ScaleForm({ close }: { close: SheetHandle<never>['close'] }) {
  const c = useColors();
  const letterScale = useAppStore((state) => state.letterScale);
  const ownScale = useAppStore((state) => state.calc.ownScale);
  const setCalc = useAppStore((state) => state.setCalc);
  const setLetterScale = useAppStore((state) => state.setLetterScale);
  // İlk açılışta seçili hazır sınırlar gelir; çoğu okulda birkaçını değiştirmek yetiyor.
  const [texts, setTexts] = useState(() => {
    const limits = ownScale ?? scaleLimits(letterScale, null);
    return SCALE_LETTERS.map((letter) => String(limits[letter] ?? ''));
  });

  const save = async () => {
    const read = readScale(texts);
    if ('error' in read) {
      ask('Sınırlar uyuşmuyor', read.error);
      return;
    }
    await setCalc({ ownScale: read.limits });
    await setLetterScale('own');
    useToast.getState().show('Okulunun sınırları kaydedildi');
    close();
  };

  return (
    <>
      <Text style={[type.body, { color: c.muted }]}>
        Her harf için gereken en düşük puan. Okulunda olmayan harfi boş bırak; en düşük sınırın altı FF sayılır.
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', columnGap: 12, rowGap: 14 }}>
        {SCALE_LETTERS.map((letter, index) => (
          <View key={letter} style={{ width: '22%', flexGrow: 1 }}>
            <Field
              label={letter}
              accessibilityLabel={`${letter} için en düşük puan`}
              value={texts[index]}
              onChangeText={(text) => setTexts((all) => all.map((old, at) => (at === index ? text : old)))}
              keyboardType="decimal-pad"
              placeholder="yok"
            />
          </View>
        ))}
      </View>
      <SaveButton label="Sınırları kaydet" onSave={save} />
    </>
  );
}
