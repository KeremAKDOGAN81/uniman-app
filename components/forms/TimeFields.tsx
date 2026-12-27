import { useState } from 'react';
import { Keyboard, StyleSheet, Text, View } from 'react-native';

import { ChipRow, Labelled, Press, useColors, type Option } from '@/components/ui';
import { type } from '@/constants/typography';
import { padTime } from '@/lib/dates';

const two = (value: number) => String(value).padStart(2, '0');
const options = (values: string[]): Option<string>[] => values.map((value) => ({ key: value, label: value }));

const HOURS = options(Array.from({ length: 24 }, (_, hour) => two(hour)));
// Ödevler çoğunlukla 23:59'da biter.
const MINUTES = [...Array.from({ length: 12 }, (_, step) => two(step * 5)), '59'];

export type TimeField = { label: string; value: string; onChange: (time: string) => void };

/** Saat alanları; dokunulan alanın saat ve dakika seçenekleri altında açılır. */
export function TimeFields({ fields }: { fields: TimeField[] }) {
  const c = useColors();
  const [active, setActive] = useState<number | null>(null);
  const field = active === null ? null : fields[active];
  const [hour, minute] = field ? padTime(field.value).split(':') : ['', ''];
  const minutes = MINUTES.includes(minute) ? MINUTES : [...MINUTES, minute].sort();

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {fields.map((item, index) => (
          <View key={item.label} style={{ flex: 1 }}>
            <Labelled label={item.label}>
              <Press
                accessibilityLabel={`${item.label}, ${padTime(item.value)}`}
                accessibilityState={{ expanded: active === index }}
                onPress={() => {
                  // Seçenekler klavyenin altında kalmasın.
                  Keyboard.dismiss();
                  setActive(active === index ? null : index);
                }}
                style={[
                  styles.field,
                  { backgroundColor: c.soft, borderColor: active === index ? c.accent : c.soft },
                ]}>
                <Text style={[type.item, { color: c.text, fontVariant: ['tabular-nums'] }]}>{padTime(item.value)}</Text>
              </Press>
            </Labelled>
          </View>
        ))}
      </View>
      {field ? (
        <View key={active} style={{ gap: 8 }}>
          <ChipRow options={HOURS} value={hour} onChange={(next) => field.onChange(`${next}:${minute}`)} />
          <ChipRow options={options(minutes)} value={minute} onChange={(next) => field.onChange(`${hour}:${next}`)} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { borderRadius: 13, borderWidth: 1.5, paddingHorizontal: 14, paddingVertical: 12 },
});
