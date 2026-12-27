import { View } from 'react-native';

import { ChipRow, Field } from '@/components/ui';
import { useCourseNames } from '@/hooks/useCourseNames';

/** Ders adı: yazılır ya da kayıtlı derslerden seçilir. */
export function CourseField({
  label = 'Ders',
  value,
  onChange,
}: {
  label?: string;
  value: string;
  onChange: (name: string) => void;
}) {
  const names = useCourseNames();
  return (
    <View style={{ gap: 10 }}>
      <Field label={label} value={value} onChangeText={onChange} placeholder="Veri Yapıları" />
      {names.length > 0 ? (
        <ChipRow options={names.map((name) => ({ key: name, label: name }))} value={value} onChange={onChange} />
      ) : null}
    </View>
  );
}
