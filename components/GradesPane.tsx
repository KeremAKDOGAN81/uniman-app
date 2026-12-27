import { Fragment, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Figure } from '@/components/Figure';
import type { GradeDraft } from '@/components/forms/GradeSheet';
import { LineItem } from '@/components/line/DayRows';
import { LineBoard, LineRow } from '@/components/line/LineBoard';
import type { SheetHandle } from '@/components/Sheet';
import { Actions, Empty, PAGE_PADDING, Press, SoftButton, TextButton, useColors } from '@/components/ui';
import { type } from '@/constants/typography';
import { confirmDelete } from '@/lib/confirm';
import { gpaBetweenStops, gradeStops } from '@/lib/dayLine';
import { computeGpa100, computeGpa4, formatGpa, pointsFromLetter } from '@/lib/gpa';
import { filterCoursesBySemester } from '@/lib/semester';
import { LETTER_GRADES, type Course, type LetterGrade } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

/** Harf notu cetveli: dersler notlarının yanında, işaret dönem ortalamasında durur. */
export function GradesPane({ sheet }: { sheet: SheetHandle<GradeDraft> }) {
  const c = useColors();
  const router = useRouter();
  const all = useAppStore((state) => state.courses);
  const semester = useAppStore((state) => state.activeSemester);
  const updateCourse = useAppStore((state) => state.updateCourse);
  const removeCourse = useAppStore((state) => state.removeCourse);
  const [openId, setOpenId] = useState<number | null>(null);
  const courses = useMemo(() => filterCoursesBySemester(all, semester), [all, semester]);

  if (courses.length === 0) {
    return (
      <View style={{ paddingHorizontal: PAGE_PADDING, paddingTop: 22 }}>
        <Empty
          title={`${semester} döneminde not yok`}
          body="Derslerinin harf notunu ekle, dönem ortalaman burada hesaplansın."
          action="Not ekle"
          onAction={() => sheet.show()}
        />
        {all.length > 0 ? (
          <TextButton label="Dönemi değiştir" onPress={() => router.push('/settings')} />
        ) : null}
      </View>
    );
  }

  const gpa = computeGpa4(courses);
  const stops = gradeStops(courses.map((course) => course.letter));
  const between = gpaBetweenStops(gpa);
  const credits = courses.reduce((sum, course) => sum + course.ects, 0);

  const setLetter = (course: Course, letter: LetterGrade) => {
    setOpenId(null);
    // Harf elle seçilince 100'lük not artık onu göstermez.
    if (letter !== course.letter) {
      void updateCourse(course.id, { name: course.name, ects: course.ects, letter, score100: null });
    }
  };

  // Satırlar tek listede durur; not değişince ders yeni yerine kayar.
  const rows = stops.flatMap((letter, stop) => {
    const here = courses.filter((course) => course.letter === letter);
    const last = stop === stops.length - 1;
    return [
      <LineRow
        key={`harf-${letter}`}
        id={`harf-${letter}`}
        left={letter}
        leftNote={pointsFromLetter(letter).toFixed(1)}
        tick
        height={here.length > 0 ? 0 : last ? 24 : 58}
        line={!last}
        index={stop}
      />,
      ...here.map((course, index) => {
        const open = openId === course.id;
        return (
          <LineRow
            key={`not-${course.id}`}
            id={`not-${course.id}`}
            height={index === here.length - 1 && !last ? 76 : 48}
            line={!last}
            index={stop}>
            <LineItem
              size="small"
              title={course.name}
              detail={`${course.ects} AKTS${course.score100 === null ? '' : `, 100'lük ${course.score100}`}`}
              open={open}
              onPress={() => setOpenId(open ? null : course.id)}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {LETTER_GRADES.map((option) => {
                  const selected = option === course.letter;
                  return (
                    <Press
                      key={option}
                      accessibilityLabel={`${course.name} notunu ${option} yap`}
                      accessibilityState={{ selected }}
                      onPress={() => setLetter(course, option)}
                      style={{
                        width: 50,
                        alignItems: 'center',
                        paddingVertical: 11,
                        borderRadius: 11,
                        backgroundColor: selected ? c.accent : c.soft,
                      }}>
                      <Text style={[type.buttonSmall, { color: selected ? c.onAccent : c.text }]}>{option}</Text>
                    </Press>
                  );
                })}
              </View>
              <Actions>
                <SoftButton label="Düzenle" onPress={() => sheet.show({ item: course })} />
                <SoftButton
                  label="Sil"
                  danger
                  onPress={() => confirmDelete('Not silinsin mi?', course.name, () => removeCourse(course.id))}
                />
              </Actions>
            </LineItem>
          </LineRow>
        );
      }),
    ];
  });

  return (
    <Fragment>
      <Figure
        value={gpa}
        digits={2}
        title="Dönem ortalaman"
        details={[semester, `${credits} AKTS, ${courses.length} ders, 100'lük ${formatGpa(computeGpa100(courses), 1)}`]}
      />
      <LineBoard
        marker={{ from: `harf-${between.above}`, to: `harf-${between.below}`, ratio: between.ratio }}
        fill={{ to: `harf-${stops[stops.length - 1]}` }}>
        {rows}
      </LineBoard>
    </Fragment>
  );
}
