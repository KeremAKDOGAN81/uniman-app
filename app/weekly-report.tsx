import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Page, PageHeader } from '@/components/Page';
import { PAGE_PADDING, RoundButton, useColors } from '@/components/ui';
import { type } from '@/constants/typography';
import { useActiveTerm, useOverallGpa, useSchedule, useTermCourses } from '@/hooks/useTermData';
import { visibleNotes } from '@/lib/termScope';
import { buildWeeklyReport } from '@/lib/weeklyReport';
import { useAppStore } from '@/store/useAppStore';

export default function WeeklyReportScreen() {
  const c = useColors();
  const router = useRouter();
  const schedule = useSchedule();
  const courses = useTermCourses();
  const term = useActiveTerm();
  const overallGpa = useOverallGpa()?.gpa ?? null;
  const reminders = useAppStore((state) => state.reminders);
  const absences = useAppStore((state) => state.absences);
  const allNotes = useAppStore((state) => state.notes);
  const report = useMemo(() => {
    const notes = term ? visibleNotes(allNotes, courses, term.id, '') : [];
    return buildWeeklyReport({ schedule, reminders, courses, absences, notes, overallGpa, termName: term?.name ?? '' });
  }, [schedule, reminders, courses, absences, allNotes, overallGpa, term]);

  return (
    <Page
      header={
        <PageHeader
          title="Haftalık rapor"
          note={report.generatedAt}
          actions={<RoundButton icon="close" label="Kapat" onPress={() => router.back()} />}
        />
      }>
      <View style={{ paddingHorizontal: PAGE_PADDING, gap: 26 }}>
        <Text style={[type.item, { color: c.text }]}>{report.headline}</Text>
        {report.sections.map((section) => (
          <View key={section.title} style={{ gap: 3 }}>
            <Text accessibilityRole="header" style={[type.label, { color: c.accent }]}>
              {section.title}
            </Text>
            {section.lines.map((line) => (
              <Text key={line} style={[type.body, { color: c.text }]}>
                {line}
              </Text>
            ))}
          </View>
        ))}
      </View>
    </Page>
  );
}
