import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import { FinalPane } from '@/components/FinalPane';
import { CourseSheet, type CourseDraft } from '@/components/forms/CourseSheet';
import { FinalSheet, type FinalDraft } from '@/components/forms/FinalSheet';
import { GradesPane } from '@/components/GradesPane';
import { Page, PageHeader } from '@/components/Page';
import { useSheet } from '@/components/Sheet';
import { RoundButton, Strip } from '@/components/ui';
import { useTermCourses } from '@/hooks/useTermData';
import { useAppStore } from '@/store/useAppStore';

type Pane = 'ortalama' | 'final';

const PANES: { key: Pane; label: string }[] = [
  { key: 'ortalama', label: 'Ortalama' },
  { key: 'final', label: 'Final' },
];

export default function CalculatorScreen() {
  const params = useLocalSearchParams<{ tab?: Pane; ders?: string; istek?: string }>();
  const [pane, setPane] = useState<Pane>('ortalama');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const courses = useTermCourses();
  const finalPlans = useAppStore((state) => state.finalPlans);
  // Boş ekranın kendi dolu düğmesi var.
  const filled =
    pane === 'ortalama' ? courses.length > 0 : finalPlans.some((plan) => courses.some(({ id }) => id === plan.courseId));
  const grades = useSheet<CourseDraft>();
  const finals = useSheet<FinalDraft>();
  const { show: showGrade } = grades;
  const { show: showFinal } = finals;

  // Programdan ya da ders sayfasından belirli bir ders için gelinmiş olabilir.
  useEffect(() => {
    if (params.tab !== 'ortalama' && params.tab !== 'final') return;
    setPane(params.tab);
    const item = useAppStore.getState().courses.find((course) => course.id === Number(params.ders));
    if (!item) return;
    if (params.tab === 'ortalama') showGrade({ item });
    else showFinal({ courseId: item.id });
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
              label={pane === 'ortalama' ? 'Ders ekle' : 'Final hesabı ekle'}
              onPress={() => (pane === 'ortalama' ? grades.show() : finals.show())}
            />
          }>
          <View style={{ marginTop: 8 }}>
            <Strip items={PANES} value={pane} onChange={setPane} />
          </View>
        </PageHeader>
      }>
      {pane === 'ortalama' ? (
        <GradesPane sheet={grades} />
      ) : (
        <FinalPane sheet={finals} selectedId={selectedId} onSelect={setSelectedId} />
      )}
      <CourseSheet sheet={grades} />
      <FinalSheet sheet={finals} onSaved={setSelectedId} />
    </Page>
  );
}
