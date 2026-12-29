import { useState } from 'react';
import { Text, View } from 'react-native';

import { SaveButton, Sheet, type SheetHandle } from '@/components/Sheet';
import { ChipRow, Field, Labelled, useColors } from '@/components/ui';
import { type } from '@/constants/typography';
import { LETTER_SCALES } from '@/constants/options';
import { ask } from '@/lib/ask';
import { matchingScale, readScale, SCALE_LETTERS, scaleLimits, type ScaleLimits } from '@/lib/gpa';
import { offerNewLetters } from '@/lib/newLetters';
import { useToast } from '@/lib/toast';
import { useAppStore } from '@/store/useAppStore';

const toTexts = (limits: ScaleLimits) => SCALE_LETTERS.map((letter) => String(limits[letter] ?? ''));

/** Harf notu sınırları; kaydedince seçili olur. `editing`: arkada formu açık duran ders, onun harfini form değiştirir. */
export function ScaleSheet({
  sheet,
  editing,
}: {
  sheet: SheetHandle<never>;
  editing?: { courseId?: number; onSaved: () => void };
}) {
  return (
    <Sheet sheet={sheet} title="Harf notu sınırları">
      <ScaleForm
        onSaved={() => {
          // Arkada açık duran form bilgi satırını örterdi; yeni sınırlar zaten o formda yazar.
          if (editing) editing.onSaved();
          else useToast.getState().show('Harf notu sınırları kaydedildi');
          sheet.close(() => offerNewLetters(editing?.courseId));
        }}
      />
    </Sheet>
  );
}

function ScaleForm({ onSaved }: { onSaved: () => void }) {
  const c = useColors();
  const letterScale = useAppStore((state) => state.letterScale);
  const ownScale = useAppStore((state) => state.calc.ownScale);
  const setCalc = useAppStore((state) => state.setCalc);
  const setLetterScale = useAppStore((state) => state.setLetterScale);
  // Seçili sınırlar gelir; çoğu okulda birkaçını değiştirmek yetiyor.
  const [texts, setTexts] = useState(() => toTexts(scaleLimits(letterScale, ownScale)));
  const typed = readScale(texts);
  const same = 'limits' in typed ? matchingScale(typed.limits, ownScale) : null;

  const save = async () => {
    if ('error' in typed) {
      ask('Sınırlar uyuşmuyor', typed.error);
      return;
    }
    if (!same) await setCalc({ ownScale: typed.limits });
    await setLetterScale(same ?? 'own');
    onSaved();
  };

  return (
    <>
      <Text style={[type.body, { color: c.muted }]}>
        Her harf için gereken en düşük puan. Okulunda olmayan harfi boş bırak; en düşük sınırın altı FF sayılır.
      </Text>
      <Labelled label="Hazır sınırlarla doldur">
        <ChipRow
          options={LETTER_SCALES.filter(({ key }) => key !== 'own' || ownScale)}
          value={same}
          onChange={(id) => setTexts(toTexts(scaleLimits(id, ownScale)))}
        />
      </Labelled>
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
