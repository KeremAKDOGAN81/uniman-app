import { useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { AbsenceSheet } from '@/components/forms/AbsenceSheet';
import { NoteSheet, type NoteDraft } from '@/components/forms/NoteSheet';
import { ReminderSheet, type ReminderDraft } from '@/components/forms/ReminderSheet';
import { LineItem } from '@/components/line/DayRows';
import { LineBoard, LineRow } from '@/components/line/LineBoard';
import { NoteRow } from '@/components/NoteRow';
import { Page } from '@/components/Page';
import { ReminderRow } from '@/components/ReminderRow';
import { useSheet } from '@/components/Sheet';
import { Actions, Empty, PAGE_PADDING, RoundButton, SoftButton, useColors } from '@/components/ui';
import { type } from '@/constants/typography';
import { useClock } from '@/hooks/useClock';
import { normalizeCourseName } from '@/lib/courseColor';
import { WEEKDAY_SHORT } from '@/lib/dates';
import { WEEKDAYS } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

export default function CourseScreen() {
  const c = useColors();
  const router = useRouter();
  const { name: param = '' } = useLocalSearchParams<{ name?: string }>();
  const now = useClock(60000);
  const courses = useAppStore((state) => state.courses);
  const schedule = useAppStore((state) => state.schedule);
  const attendance = useAppStore((state) => state.attendance);
  const examTargets = useAppStore((state) => state.examTargets);
  const notes = useAppStore((state) => state.notes);
  const reminders = useAppStore((state) => state.reminders);
  const noteSheet = useSheet<NoteDraft>();
  const reminderSheet = useSheet<ReminderDraft>();
  const absenceSheet = useSheet<string>();
  const [openKey, setOpenKey] = useState<string | null>(null);
  const toggle = (key: string) => setOpenKey((last) => (last === key ? null : key));

  const key = normalizeCourseName(param);
  const same = (text: string) => normalizeCourseName(text) === key;
  const slots = schedule
    .filter((item) => same(item.title))
    .sort((a, b) => WEEKDAYS.indexOf(a.weekday) - WEEKDAYS.indexOf(b.weekday) || a.startTime.localeCompare(b.startTime));
  const grade = courses.find((item) => same(item.name));
  const missed = attendance.find((item) => same(item.name));
  const final = examTargets.find((item) => same(item.name));
  const courseNotes = notes
    .filter((note) => same(note.courseName || note.title))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.localeCompare(a.createdAt));
  const courseReminders = reminders
    .filter((item) => same(item.courseName || item.title) || same(item.title))
    .sort((a, b) => Number(a.done) - Number(b.done) || a.dueAt.localeCompare(b.dueAt));
  const name =
    slots[0]?.title ?? grade?.name ?? missed?.name ?? final?.name ?? courseNotes[0]?.courseName ?? param;
  const known =
    slots.length + courseNotes.length + courseReminders.length > 0 || Boolean(grade || missed || final);

  const header = (
    <View style={{ flexDirection: 'row', paddingHorizontal: 10, paddingTop: 8 }}>
      <RoundButton icon="chevron-back" label="Geri" onPress={() => router.back()} />
    </View>
  );

  if (!key || !known) {
    return (
      <Page header={header}>
        <View style={{ paddingHorizontal: PAGE_PADDING }}>
          <Empty
            title="Bu derse ait kayıt kalmadı"
            action="Ana sayfaya dön"
            onAction={() => router.navigate('/(tabs)')}
          />
        </View>
      </Page>
    );
  }

  const calculator = (tab: 'agno' | 'final', adding: boolean) =>
    router.navigate({
      pathname: '/(tabs)/calculator',
      params: { tab, istek: String(Date.now()), ders: adding ? name : '' },
    });
  const facts = [
    grade ? `Harf notu ${grade.letter}, ${grade.ects} AKTS` : null,
    missed ? `Devamsızlık ${missed.used}/${missed.limit}` : null,
    final ? (final.requiredFinal <= 0 ? 'Final olmadan da geçiyorsun' : `Finalden gereken ${final.requiredFinal}`) : null,
  ].filter((fact) => fact !== null);

  const heading = (id: string, text: string, height = 38) => (
    <LineRow key={id} id={id} height={height}>
      <Text accessibilityRole="header" style={[type.label, { color: c.muted }]}>
        {text}
      </Text>
    </LineRow>
  );
  const lastNote = courseNotes.length - 1;

  return (
    <Page header={header}>
      <View style={{ paddingHorizontal: PAGE_PADDING, gap: 14, paddingBottom: 30 }}>
        <View style={{ gap: 6 }}>
          <Text accessibilityRole="header" style={[type.lead, { color: c.text }]}>
            {name}
          </Text>
          {facts.map((fact) => (
            <Text key={fact} style={[type.small, { color: c.muted }]}>
              {fact}
            </Text>
          ))}
        </View>
        <Actions>
          <SoftButton label="Not yaz" onPress={() => noteSheet.show({ courseName: name })} />
          <SoftButton label="Devamsızlık ekle" onPress={() => absenceSheet.show(name)} />
          <SoftButton label="Sınav ya da ödev ekle" onPress={() => reminderSheet.show({ courseName: name })} />
          <SoftButton label={grade ? "AGNO'da aç" : 'Harf notu ekle'} onPress={() => calculator('agno', !grade)} />
          <SoftButton label={final ? 'Final hesabını aç' : 'Final hesapla'} onPress={() => calculator('final', !final)} />
        </Actions>
      </View>

      <LineBoard>
        {heading('b-dersler', 'Dersler')}
        {slots.length > 0 ? (
          slots.map((item) => (
            <LineRow key={`ders-${item.id}`} id={`ders-${item.id}`} left={WEEKDAY_SHORT[item.weekday]} segment={34} height={62}>
              <LineItem
                size="small"
                title={`${item.startTime}–${item.endTime}`}
                detail={item.room || undefined}
                onPress={() =>
                  router.navigate({
                    pathname: '/(tabs)/schedule',
                    params: { gun: item.weekday, istek: String(Date.now()) },
                  })
                }
              />
            </LineRow>
          ))
        ) : (
          <LineRow id="ders-yok" height={58}>
            <LineItem size="small" faded title="Programda yok" />
          </LineRow>
        )}

        {courseReminders.length > 0 ? heading('b-hatirlatma', 'Sınav ve ödevler') : null}
        {courseReminders.map((item, index) => (
          <ReminderRow
            key={`h-${item.id}`}
            item={item}
            now={now}
            index={index}
            open={openKey === `h-${item.id}`}
            onToggle={() => toggle(`h-${item.id}`)}
            onEdit={() => reminderSheet.show({ item })}
          />
        ))}

        {heading('b-notlar', 'Notlar')}
        {courseNotes.length > 0 ? (
          courseNotes.map((note, index) => (
            <NoteRow
              key={`n-${note.id}`}
              note={note}
              now={now}
              index={index}
              last={index === lastNote}
              showCourse={false}
              open={openKey === `n-${note.id}`}
              onToggle={() => toggle(`n-${note.id}`)}
              onEdit={() => noteSheet.show({ item: note })}
            />
          ))
        ) : (
          <LineRow id="not-yok" height={40} line={false}>
            <LineItem size="small" faded title="Bu derse not yazmadın" />
          </LineRow>
        )}
      </LineBoard>

      <NoteSheet sheet={noteSheet} />
      <ReminderSheet sheet={reminderSheet} />
      <AbsenceSheet sheet={absenceSheet} />
    </Page>
  );
}
