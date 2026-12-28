import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Figure } from '@/components/Figure';
import { PriorSheet } from '@/components/forms/PriorSheet';
import { TargetSheet } from '@/components/forms/TargetSheet';
import { LineItem } from '@/components/line/DayRows';
import { LineBoard, LineRow } from '@/components/line/LineBoard';
import { Page, PageHeader } from '@/components/Page';
import { useSheet } from '@/components/Sheet';
import {
  Actions,
  ChipRow,
  PAGE_PADDING,
  PrimaryButton,
  RoundButton,
  SoftButton,
  TextButton,
  useColors,
  type Option,
} from '@/components/ui';
import { type } from '@/constants/typography';
import { useOverallGpa, useTargetPlan } from '@/hooks/useTermData';
import type { RepeatRule } from '@/lib/calcSettings';
import { confirmDelete } from '@/lib/confirm';
import { computeGpa4, formatGpa } from '@/lib/gpa';
import { repeatedCourses, targetMessage } from '@/lib/overallGpa';
import { termCount } from '@/lib/termScope';
import { useAppStore } from '@/store/useAppStore';

const REPEATS: Option<RepeatRule>[] = [
  { key: 'last', label: 'Son not sayılır' },
  { key: 'best', label: 'Yüksek not sayılır' },
];

/** Bütün dönemlerin ortalaması, hedef ve tekrar alınan derslerin kuralı. */
export default function AverageScreen() {
  const c = useColors();
  const router = useRouter();
  const terms = useAppStore((state) => state.terms);
  const courses = useAppStore((state) => state.courses);
  const activeTermId = useAppStore((state) => state.activeTermId);
  const calc = useAppStore((state) => state.calc);
  const setCalc = useAppStore((state) => state.setCalc);
  const overall = useOverallGpa();
  const plan = useTargetPlan();
  const targetSheet = useSheet();
  const priorSheet = useSheet();
  const [priorOpen, setPriorOpen] = useState(false);

  const rows = useMemo(
    () => [...terms].sort((a, b) => b.position - a.position || b.id - a.id),
    [terms]
  );
  const repeated = useMemo(() => repeatedCourses(courses, terms, calc.repeats), [courses, terms, calc.repeats]);
  const { prior, target } = calc;

  return (
    <Page
      header={
        <PageHeader
          title="Genel ortalama"
          actions={<RoundButton icon="close" label="Kapat" onPress={() => router.back()} />}
        />
      }>
      {overall ? (
        <Figure
          value={overall.gpa}
          digits={2}
          title="Genel ortalaman"
          details={[`${overall.credits} AKTS`, prior ? 'Önceki ortalaman içinde' : `${overall.count} ders`]}
        />
      ) : (
        <Text style={[type.body, { color: c.muted, paddingHorizontal: PAGE_PADDING, paddingBottom: 26 }]}>
          Harf notlarını ya da önceki ortalamanı girince genel ortalaman burada görünür.
        </Text>
      )}

      <View style={{ paddingHorizontal: PAGE_PADDING, paddingBottom: 34, gap: 14, alignItems: 'flex-start' }}>
        {target !== null && plan ? (
          <>
            <View style={{ gap: 3 }}>
              <Text accessibilityRole="header" style={[type.item, { color: c.text }]}>
                {`Hedefin ${formatGpa(target)}`}
              </Text>
              <Text style={[type.body, { color: c.text }]}>{targetMessage(plan)}</Text>
            </View>
            <Actions>
              <SoftButton label="Hedefi değiştir" onPress={() => targetSheet.show()} />
              <SoftButton
                label="Hedefi sil"
                danger
                onPress={() =>
                  confirmDelete('Hedef silinsin mi?', `Hedefin ${formatGpa(target)}`, () => setCalc({ target: null }))
                }
              />
            </Actions>
          </>
        ) : (
          <PrimaryButton label="Hedef koy" onPress={() => targetSheet.show()} />
        )}
      </View>

      <LineBoard marker={{ from: `donem-${activeTermId}` }}>
        {rows.map((term, index) => {
          const mine = courses.filter((course) => course.termId === term.id);
          const gpa = computeGpa4(mine);
          return (
            <LineRow
              key={term.id}
              id={`donem-${term.id}`}
              left={gpa === null ? undefined : formatGpa(gpa)}
              node={term.id === activeTermId ? undefined : 'open'}
              height={64}
              index={index}>
              <LineItem size="small" title={term.name} detail={termCount(mine)} faded={gpa === null} />
            </LineRow>
          );
        })}
        <LineRow
          key="onceki"
          id="onceki"
          left={prior ? formatGpa(prior.gpa) : undefined}
          node="open"
          height={40}
          line={false}
          index={rows.length}>
          <LineItem
            size="small"
            title={prior ? 'Daha önceki dersler' : 'Önceki ortalamanı ekle'}
            detail={prior ? `${prior.credits} AKTS` : 'Uygulamaya eklemediğin dönemler için'}
            open={prior !== null && priorOpen}
            onPress={() => (prior ? setPriorOpen(!priorOpen) : priorSheet.show())}>
            {prior ? (
              <Actions>
                <SoftButton label="Düzenle" onPress={() => priorSheet.show()} />
                <SoftButton
                  label="Sil"
                  danger
                  onPress={() =>
                    confirmDelete('Önceki ortalaman silinsin mi?', `${formatGpa(prior.gpa)}, ${prior.credits} AKTS`, () =>
                      setCalc({ prior: null })
                    )
                  }
                />
              </Actions>
            ) : null}
          </LineItem>
        </LineRow>
      </LineBoard>
      <View style={{ paddingLeft: 100, alignItems: 'flex-start' }}>
        <TextButton label="Dönemleri aç" onPress={() => router.push('/terms')} />
      </View>

      <View style={{ paddingHorizontal: PAGE_PADDING, paddingTop: 26, gap: 12 }}>
        <Text accessibilityRole="header" style={[type.item, { color: c.text }]}>
          Tekrar alınan derste
        </Text>
        <ChipRow options={REPEATS} value={calc.repeats} onChange={(repeats) => void setCalc({ repeats })} />
        {repeated.length > 0 ? (
          repeated.map(({ counted, dropped }) => (
            <Text key={counted.id} style={[type.small, { color: c.muted }]}>
              {`${counted.name}: ${counted.letter} sayılıyor, ${dropped.map((course) => course.letter).join(' ve ')} sayılmıyor`}
            </Text>
          ))
        ) : (
          <Text style={[type.small, { color: c.muted }]}>
            Bir dersin tekrarını eklerken eskisine bağlarsan ikisinden yalnızca biri sayılır.
          </Text>
        )}
      </View>

      <TargetSheet sheet={targetSheet} />
      <PriorSheet sheet={priorSheet} />
    </Page>
  );
}
