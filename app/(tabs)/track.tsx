import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import { AttendancePane } from '@/components/AttendancePane';
import { AbsenceSheet } from '@/components/forms/AbsenceSheet';
import { AttendanceSheet, type AttendanceDraft } from '@/components/forms/AttendanceSheet';
import { ReminderSheet, type ReminderDraft } from '@/components/forms/ReminderSheet';
import { Page, PageHeader } from '@/components/Page';
import { RemindersPane } from '@/components/RemindersPane';
import { useSheet } from '@/components/Sheet';
import { RoundButton, Strip } from '@/components/ui';
import { useClock } from '@/hooks/useClock';
import { useTermCourses } from '@/hooks/useTermData';
import { visibleReminders } from '@/lib/termScope';
import { useAppStore } from '@/store/useAppStore';

type Pane = 'hatirlatma' | 'devamsizlik';

const PANES: { key: Pane; label: string }[] = [
  { key: 'hatirlatma', label: 'Hatırlatma' },
  { key: 'devamsizlik', label: 'Devamsızlık' },
];

export default function TrackScreen() {
  const params = useLocalSearchParams<{ bolum?: Pane; istek?: string }>();
  const [pane, setPane] = useState<Pane>('hatirlatma');
  const now = useClock(60000);
  const courses = useTermCourses();
  const reminders = useAppStore((state) => state.reminders);
  const activeTermId = useAppStore((state) => state.activeTermId);
  // Boş ekranın kendi dolu düğmesi var.
  const filled =
    pane === 'hatirlatma'
      ? visibleReminders(reminders, courses, activeTermId, now).length > 0
      : courses.length > 0;
  const reminder = useSheet<ReminderDraft>();
  const attendance = useSheet<AttendanceDraft>();
  const absence = useSheet<number>();

  useEffect(() => {
    if (params.bolum) setPane(params.bolum);
  }, [params.bolum, params.istek]);

  return (
    <Page
      header={
        <PageHeader
          title="Takip"
          actions={
            <RoundButton
              icon="add"
              filled={filled}
              label={pane === 'hatirlatma' ? 'Hatırlatma ekle' : 'Dersi takibe al'}
              onPress={() => (pane === 'hatirlatma' ? reminder.show() : attendance.show())}
            />
          }>
          <View style={{ marginTop: 8 }}>
            <Strip items={PANES} value={pane} onChange={setPane} />
          </View>
        </PageHeader>
      }>
      {pane === 'hatirlatma' ? (
        <RemindersPane sheet={reminder} />
      ) : (
        <AttendancePane sheet={attendance} absence={absence} />
      )}
      <ReminderSheet sheet={reminder} />
      <AttendanceSheet sheet={attendance} />
      <AbsenceSheet sheet={absence} />
    </Page>
  );
}
