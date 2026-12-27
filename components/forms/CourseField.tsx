import { View } from 'react-native';

import { ChipRow, Field, Labelled, type Option } from '@/components/ui';
import { useTermCourses } from '@/hooks/useTermData';
import { NO_COURSE, type CourseChoice } from '@/lib/courseChoice';
import { normalizeCourseName } from '@/lib/courseName';
import { useAppStore } from '@/store/useAppStore';

const NONE = 0;

/**
 * Dönemin derslerinden seçilir; yeni kayıtta adı yazılarak yeni ders de açılabilir.
 * Arşivdeki dönemde yalnızca seçilir, çünkü yazılan ders etkin döneme açılır.
 */
export function CourseField({
  label = 'Ders',
  value,
  onChange,
  termId,
  allowNew = true,
  optional = false,
}: {
  label?: string;
  value: CourseChoice;
  onChange: (next: CourseChoice) => void;
  termId: number;
  allowNew?: boolean;
  optional?: boolean;
}) {
  const activeTermId = useAppStore((state) => state.activeTermId);
  const courses = useTermCourses(termId);
  const writable = allowNew && termId === activeTermId;

  const key = normalizeCourseName(value.name);
  const selected = value.courseId ?? courses.find((course) => normalizeCourseName(course.name) === key)?.id ?? null;
  const options: Option<number>[] = [...courses]
    .sort((a, b) => a.name.localeCompare(b.name, 'tr'))
    .map((course) => ({ key: course.id, label: course.name }));
  if (optional) options.unshift({ key: NONE, label: 'Ders seçilmedi' });

  const chips = (
    <ChipRow
      options={options}
      value={selected ?? (optional && !key ? NONE : null)}
      onChange={(id) => {
        const course = courses.find((item) => item.id === id);
        onChange(course ? { courseId: course.id, name: course.name } : NO_COURSE);
      }}
    />
  );

  if (!writable) return <Labelled label={label}>{chips}</Labelled>;
  return (
    <View style={{ gap: 10 }}>
      <Field
        label={label}
        value={value.name}
        onChangeText={(name) => onChange({ courseId: null, name })}
        placeholder="Veri Yapıları"
      />
      {courses.length > 0 ? chips : null}
    </View>
  );
}
