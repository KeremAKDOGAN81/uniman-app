import { useEffect, useState } from 'react';
import { Keyboard, StyleSheet, Text, View } from 'react-native';

import { ChipRow, Labelled, Press, useColors, type Option } from '@/components/ui';
import { type } from '@/constants/typography';
import { padTime } from '@/lib/dates';

const two = (value: number) => String(value).padStart(2, '0');
const options = (values: string[]): Option<string>[] => values.map((value) => ({ key: value, label: value }));

const HOURS = options(Array.from({ length: 24 }, (_, hour) => two(hour)));
// Ödevler çoğunlukla 23:59'da biter.
const MINUTES = [...Array.from({ length: 12 }, (_, step) => two(step * 5)), '59'];

export type TimeField = {
  /** Formdaki bütün saatler içinde tek. */
  id: string;
  label: string;
  value: string;
  onChange: (time: string) => void;
};

/** Seçenekleri açık duran saat. Formda aynı anda en çok biri açıktır, yazı alanına geçilince o da kapanır. */
export function useOpenTime() {
  const [openTime, setOpenTime] = useState<string | null>(null);
  useEffect(() => {
    const listener = Keyboard.addListener('keyboardDidShow', () => setOpenTime(null));
    return () => listener.remove();
  }, []);
  return [openTime, setOpenTime] as const;
}

/** Saat alanları; dokunulan alanın saat ve dakika seçenekleri altında açılır. */
export function TimeFields({
  fields,
  open,
  onOpen,
}: {
  fields: TimeField[];
  open: string | null;
  onOpen: (id: string | null) => void;
}) {
  const c = useColors();
  const field = fields.find((item) => item.id === open);
  const [hour, minute] = field ? padTime(field.value).split(':') : ['', ''];
  const minutes = MINUTES.includes(minute) ? MINUTES : [...MINUTES, minute].sort();

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {fields.map((item) => (
          <View key={item.id} style={{ flex: 1 }}>
            <Labelled label={item.label}>
              <Press
                accessibilityLabel={`${item.label}, ${padTime(item.value)}`}
                accessibilityState={{ expanded: open === item.id }}
                onPress={() => {
                  // Seçenekler klavyenin altında kalmasın.
                  Keyboard.dismiss();
                  onOpen(open === item.id ? null : item.id);
                }}
                style={[
                  styles.field,
                  { backgroundColor: c.soft, borderColor: open === item.id ? c.accent : c.soft },
                ]}>
                <Text style={[type.item, { color: c.text, fontVariant: ['tabular-nums'] }]}>{padTime(item.value)}</Text>
              </Press>
            </Labelled>
          </View>
        ))}
      </View>
      {field ? (
        <View key={field.id} style={{ gap: 8 }}>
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
