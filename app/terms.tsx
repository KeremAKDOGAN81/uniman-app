import { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { CourseSheet, type CourseDraft } from '@/components/forms/CourseSheet';
import { TermSheet, type TermDraft } from '@/components/forms/TermSheet';
import { LineItem } from '@/components/line/DayRows';
import { LineBoard, LineRow } from '@/components/line/LineBoard';
import { Page, PageHeader } from '@/components/Page';
import { useSheet } from '@/components/Sheet';
import {
  Actions,
  PAGE_PADDING,
  Press,
  PrimaryButton,
  RoundButton,
  SoftButton,
  TextButton,
  useColors,
} from '@/components/ui';
import { type } from '@/constants/typography';
import { useTermCourses } from '@/hooks/useTermData';
import { ask } from '@/lib/ask';
import { confirmDelete } from '@/lib/confirm';
import { formatTurkishDay } from '@/lib/dates';
import { describeTerm, termSummary } from '@/lib/termScope';
import { useToast } from '@/lib/toast';
import type { Term } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

function termDates({ startsOn, endsOn }: Term): string | null {
  if (startsOn && endsOn) return `${formatTurkishDay(startsOn)} – ${formatTurkishDay(endsOn)}`;
  if (startsOn) return `İlk ders günü ${formatTurkishDay(startsOn)}`;
  return endsOn ? `Son ders günü ${formatTurkishDay(endsOn)}` : null;
}

/** Etkin dönem üstte, arşiv altında yeniden eskiye. */
export default function TermsScreen() {
  const c = useColors();
  const router = useRouter();
  const terms = useAppStore((state) => state.terms);
  const activeTermId = useAppStore((state) => state.activeTermId);
  const termSheet = useSheet<TermDraft>();
  const courseSheet = useSheet<CourseDraft>();
  const [openId, setOpenId] = useState<number | null>(null);

  const active = terms.find((term) => term.id === activeTermId);
  const archive = terms
    .filter((term) => term.id !== activeTermId)
    .sort((a, b) => b.position - a.position || b.id - a.id);

  const row = (term: Term, index: number, last: boolean) => (
    <TermRow
      key={term.id}
      term={term}
      activeName={term.id === activeTermId ? null : (active?.name ?? '')}
      index={index}
      last={last}
      open={openId === term.id}
      onToggle={() => setOpenId((now) => (now === term.id ? null : term.id))}
      onEdit={() => termSheet.show({ mode: 'edit', item: term })}
      onAddCourse={() => courseSheet.show({ termId: term.id })}
    />
  );

  return (
    <Page
      header={
        <PageHeader
          title="Dönemler"
          actions={<RoundButton icon="close" label="Kapat" onPress={() => router.back()} />}
        />
      }>
      <LineBoard marker={active ? { from: `donem-${active.id}`, label: 'Etkin' } : null}>
        {active ? row(active, 0, false) : null}
        <LineRow key="arsiv" id="arsiv" height={38} index={1}>
          <Text accessibilityRole="header" style={[type.label, { color: c.muted }]}>
            Arşiv
          </Text>
        </LineRow>
        {archive.length > 0 ? (
          archive.map((term, index) => row(term, index + 2, index === archive.length - 1))
        ) : (
          <LineRow key="arsiv-bos" id="arsiv-bos" height={40} line={false} index={2}>
            <LineItem size="small" faded title="Yeni dönem başlatınca eskisi buraya kaydedilir." />
          </LineRow>
        )}
      </LineBoard>

      <View style={{ paddingHorizontal: PAGE_PADDING, paddingTop: 34, gap: 14 }}>
        <PrimaryButton label="Yeni dönem başlat" onPress={() => termSheet.show({ mode: 'start' })} />
        <View style={{ alignItems: 'center' }}>
          <TextButton label="Geçmiş dönem ekle" onPress={() => termSheet.show({ mode: 'past' })} />
        </View>
      </View>

      <TermSheet sheet={termSheet} />
      <CourseSheet sheet={courseSheet} />
    </Page>
  );
}

function TermRow({
  term,
  activeName,
  index,
  last,
  open,
  onToggle,
  onEdit,
  onAddCourse,
}: {
  term: Term;
  /** Arşivdeki dönemde şu an etkin olanın adı, etkin dönemin kendisinde null. */
  activeName: string | null;
  index: number;
  last: boolean;
  open: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onAddCourse: () => void;
}) {
  const c = useColors();
  const router = useRouter();
  const courses = useTermCourses(term.id);
  const activateTerm = useAppStore((state) => state.activateTerm);
  const removeTerm = useAppStore((state) => state.removeTerm);
  const toast = useToast((state) => state.show);

  const activate = () =>
    ask(
      `${term.name} etkin olsun mu?`,
      `Ana sayfa ve program bu dönemi gösterir, ${activeName} arşive kaydedilir.`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Etkin yap',
          onPress: () => void activateTerm(term.id).then(() => toast(`${term.name} etkin`)),
        },
      ]
    );
  const remove = () => {
    const contents = describeTerm(term.id, useAppStore.getState());
    confirmDelete(
      'Dönem silinsin mi?',
      contents ? `${term.name} ile birlikte ${contents} silinecek. Geri alınamaz.` : term.name,
      () => removeTerm(term.id)
    );
  };

  return (
    <LineRow
      id={`donem-${term.id}`}
      node={activeName === null ? undefined : 'open'}
      height={last ? 40 : 76}
      line={!last}
      index={index}>
      <LineItem
        title={term.name}
        detail={[termSummary(courses), termDates(term)].filter(Boolean).join('\n')}
        open={open}
        onPress={onToggle}>
        {courses.length > 0 ? (
          <View>
            {[...courses]
              .sort((a, b) => a.name.localeCompare(b.name, 'tr'))
              .map((course) => (
                <Press
                  key={course.id}
                  onPress={() => router.push({ pathname: '/course', params: { id: course.id } })}
                  accessibilityLabel={`${course.name}, ${course.letter ? `harf notu ${course.letter}` : 'notu girilmedi'}, dersi aç`}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
                  <Text style={[type.itemSmall, { color: c.text, flex: 1 }]}>{course.name}</Text>
                  {course.letter ? <Text style={[type.timeStrong, { color: c.text }]}>{course.letter}</Text> : null}
                </Press>
              ))}
          </View>
        ) : null}
        <Actions>
          {activeName === null ? null : (
            <>
              <SoftButton label="Etkin yap" onPress={activate} />
              <SoftButton label="Ders ekle" onPress={onAddCourse} />
            </>
          )}
          <SoftButton label="Düzenle" onPress={onEdit} />
          {activeName === null ? null : <SoftButton label="Sil" danger onPress={remove} />}
        </Actions>
      </LineItem>
    </LineRow>
  );
}
