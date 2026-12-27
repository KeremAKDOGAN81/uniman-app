import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import { FinalPane } from '@/components/FinalPane';
import { FinalSheet, type FinalDraft } from '@/components/forms/FinalSheet';
import { GradeSheet, type GradeDraft } from '@/components/forms/GradeSheet';
import { GradesPane } from '@/components/GradesPane';
import { Page, PageHeader } from '@/components/Page';
import { useSheet } from '@/components/Sheet';
import { RoundButton, Strip } from '@/components/ui';
import { filterCoursesBySemester } from '@/lib/semester';
import { useAppStore } from '@/store/useAppStore';

type Pane = 'agno' | 'final';

const PANES: { key: Pane; label: string }[] = [
  { key: 'agno', label: 'AGNO' },
  { key: 'final', label: 'Final' },
];

export default function CalculatorScreen() {
  const params = useLocalSearchParams<{ tab?: Pane; ders?: string; istek?: string }>();
  const [pane, setPane] = useState<Pane>('agno');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const filled = useAppStore((state) =>
    pane === 'agno'
      ? filterCoursesBySemester(state.courses, state.activeSemester).length > 0
      : state.examTargets.length > 0
  );
  const grades = useSheet<GradeDraft>();
  const finals = useSheet<FinalDraft>();
  const { show: showGrade } = grades;
  const { show: showFinal } = finals;

  // Programdan ya da ders sayfasından belirli bir ders için gelinmiş olabilir.
  useEffect(() => {
    if (params.tab !== 'agno' && params.tab !== 'final') return;
    setPane(params.tab);
    const name = params.ders?.trim();
    if (!name) return;
    if (params.tab === 'agno') showGrade({ name });
    else showFinal({ name });
  }, [params.tab, params.ders, params.istek, showGrade, showFinal]);

  return (
    <Page
      header={
        <PageHeader
          title="Hesap"
          actions={
            <RoundButton
              icon="add"
              filled={filled}
              label={pane === 'agno' ? 'Not ekle' : 'Final hesabı ekle'}
              onPress={() => (pane === 'agno' ? grades.show() : finals.show())}
            />
          }>
          <View style={{ marginTop: 8 }}>
            <Strip items={PANES} value={pane} onChange={setPane} />
          </View>
        </PageHeader>
      }>
      {pane === 'agno' ? (
        <GradesPane sheet={grades} />
      ) : (
        <FinalPane sheet={finals} selectedId={selectedId} onSelect={setSelectedId} />
      )}
      <GradeSheet sheet={grades} />
      <FinalSheet sheet={finals} onSaved={setSelectedId} />
    </Page>
  );
}
