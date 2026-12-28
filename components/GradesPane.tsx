import { Fragment, useState } from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { Figure } from '@/components/Figure';
import type { CourseDraft } from '@/components/forms/CourseSheet';
import { LineItem } from '@/components/line/DayRows';
import { LineBoard, LineRow } from '@/components/line/LineBoard';
import type { SheetHandle } from '@/components/Sheet';
import { Actions, Empty, PAGE_PADDING, Press, SoftButton, useColors } from '@/components/ui';
import { type } from '@/constants/typography';
import { useActiveTerm, useOverallGpa, useTargetPlan, useTermCourses } from '@/hooks/useTermData';
import { confirmDelete } from '@/lib/confirm';
import { gpaBetweenStops, gradeStops } from '@/lib/dayLine';
import { computeGpa100, computeGpa4, formatGpa, pointsFromLetter, scaleLimits } from '@/lib/gpa';
import { targetBrief } from '@/lib/overallGpa';
import { LETTER_GRADES, type Course, type LetterGrade } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

/** Harf notu cetveli: dersler notlarının yanında, işaret dönem ortalamasında durur. */
export function GradesPane({ sheet }: { sheet: SheetHandle<CourseDraft> }) {
  const c = useColors();
  const courses = useTermCourses();
  const letterScale = useAppStore((state) => state.letterScale);
  const ownScale = useAppStore((state) => state.calc.ownScale);
  const [openId, setOpenId] = useState<number | null>(null);

  if (courses.length === 0) {
    return (
      <Fragment>
        <TermLink />
        <OverallLink />
        <View style={{ paddingHorizontal: PAGE_PADDING, paddingTop: 8 }}>
          <Empty
            title="Bu dönemde ders yok"
            body="Derslerini ekle, harf notlarını girince dönem ortalaman burada hesaplansın."
            action="Ders ekle"
            onAction={() => sheet.show()}
          />
        </View>
      </Fragment>
    );
  }

  const graded = courses.flatMap((course) => (course.letter ? [{ ...course, letter: course.letter }] : []));
  const ungraded = courses.filter((course) => !course.letter);
  const gpa = computeGpa4(graded);
  const gpa100 = computeGpa100(graded, scaleLimits(letterScale, ownScale));
  const between = gpa === null ? null : gpaBetweenStops(gpa);
  const stops = graded.length > 0 ? gradeStops(graded.map((course) => course.letter)) : [];
  const credits = graded.reduce((sum, course) => sum + (course.credits ?? 0), 0);

  const courseRow = (course: Course, index: number, height: number, line: boolean) => {
    const open = openId === course.id;
    const detail = [
      course.credits === null ? null : `${course.credits} AKTS`,
      course.score100 === null ? null : `100'lük ${course.score100}`,
    ].filter(Boolean);
    return (
      <LineRow key={`not-${course.id}`} id={`not-${course.id}`} height={height} line={line} index={index}>
        <LineItem
          size="small"
          title={course.name}
          detail={detail.join(', ') || undefined}
          faded={!course.letter}
          open={open}
          onPress={() => setOpenId(open ? null : course.id)}>
          <CourseGrade course={course} sheet={sheet} onDone={() => setOpenId(null)} />
        </LineItem>
      </LineRow>
    );
  };

  // Satırlar tek listede durur; not değişince ders yeni yerine kayar.
  const rows = stops.flatMap((letter, stop) => {
    const here = graded.filter((course) => course.letter === letter);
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
      ...here.map((course, index) => courseRow(course, stop, index === here.length - 1 && !last ? 76 : 48, !last)),
    ];
  });
  if (ungraded.length > 0) {
    rows.push(
      <LineRow key="notsuz" id="notsuz" height={38} line={false} index={stops.length}>
        <Text
          accessibilityRole="header"
          style={[type.label, { color: c.muted, paddingTop: graded.length > 0 ? 26 : 0, paddingBottom: 10 }]}>
          Notu girilmedi
        </Text>
      </LineRow>,
      ...ungraded.map((course) => courseRow(course, stops.length, 52, false))
    );
  }

  return (
    <Fragment>
      <TermLink />
      {gpa === null || gpa100 === null ? (
        <Text style={[type.body, { color: c.muted, paddingHorizontal: PAGE_PADDING, paddingBottom: 26 }]}>
          Harf notlarını girince dönem ortalaman burada görünür.
        </Text>
      ) : (
        <Figure
          value={gpa}
          digits={2}
          title="Dönem ortalaman"
          details={[`${credits} AKTS, ${graded.length} ders`, `100'lük ${formatGpa(gpa100, 1)}`]}
        />
      )}
      <OverallLink />
      <LineBoard
        marker={between && { from: `harf-${between.above}`, to: `harf-${between.below}`, ratio: between.ratio }}
        fill={between ? { to: `harf-${stops[stops.length - 1]}` } : undefined}>
        {rows}
      </LineBoard>
    </Fragment>
  );
}

/** Etkin dönemin adı; dokununca dönemler ve arşiv açılır. */
function TermLink() {
  const c = useColors();
  const router = useRouter();
  const term = useActiveTerm();
  if (!term) return null;
  return (
    <Press
      onPress={() => router.push('/terms')}
      accessibilityLabel={`${term.name}, dönemleri aç`}
      hitSlop={6}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: 4,
        paddingVertical: 6,
        marginHorizontal: PAGE_PADDING,
        marginBottom: 12,
      }}>
      <Text style={[type.smallStrong, { color: c.text }]}>{term.name}</Text>
      <Ionicons name="chevron-forward" size={15} color={c.muted} />
    </Press>
  );
}

/** Genel ortalama ve hedefin durumu; dokununca kendi sayfası açılır. */
function OverallLink() {
  const c = useColors();
  const router = useRouter();
  const overall = useOverallGpa();
  const plan = useTargetPlan();
  const target = useAppStore((state) => state.calc.target);
  const value = overall ? formatGpa(overall.gpa) : null;
  const detail = plan && target !== null
    ? targetBrief(plan, target)
    : overall
      ? 'Hedef koy, bu dönem kaç gerektiğini gör'
      : 'Önceki ortalamanı ve hedefini gir';
  return (
    <Press
      onPress={() => router.push('/average')}
      accessibilityLabel={[`Genel ortalama${value ? ` ${value}` : ''}`, detail].join(', ')}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: 48,
        marginHorizontal: PAGE_PADDING,
        marginBottom: 28,
      }}>
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={[type.itemSmall, { color: c.text }]}>Genel ortalama</Text>
        <Text style={[type.small, { color: c.muted }]}>{detail}</Text>
      </View>
      {value ? <Text style={[type.sheetTitle, { color: c.text, fontVariant: ['tabular-nums'] }]}>{value}</Text> : null}
      <Ionicons name="chevron-forward" size={19} color={c.muted} />
    </Press>
  );
}

/** Açılan dersin harfleri ve işlemleri. */
function CourseGrade({
  course,
  sheet,
  onDone,
}: {
  course: Course;
  sheet: SheetHandle<CourseDraft>;
  onDone: () => void;
}) {
  const c = useColors();
  const router = useRouter();
  const updateCourse = useAppStore((state) => state.updateCourse);

  const pick = (letter: LetterGrade) => {
    onDone();
    // AKTS'siz not ortalamaya giremez; form ikisini birlikte ister.
    if (!course.credits) {
      sheet.show({ item: course, letter });
      return;
    }
    // Harf elle seçilince 100'lük not artık onu göstermez.
    if (letter !== course.letter) void updateCourse(course.id, { letter, score100: null });
  };

  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {LETTER_GRADES.map((option) => {
          const selected = option === course.letter;
          return (
            <Press
              key={option}
              accessibilityLabel={`${course.name} notunu ${option} yap`}
              accessibilityState={{ selected }}
              onPress={() => pick(option)}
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
        <SoftButton label="Dersi aç" onPress={() => router.push({ pathname: '/course', params: { id: course.id } })} />
        {course.letter ? (
          <SoftButton
            label="Notu sil"
            danger
            onPress={() =>
              confirmDelete('Not silinsin mi?', course.name, async () => {
                await updateCourse(course.id, { letter: null, score100: null });
                onDone();
              })
            }
          />
        ) : null}
      </Actions>
    </>
  );
}
