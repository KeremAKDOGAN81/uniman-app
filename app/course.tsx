import { useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { AbsenceDays } from '@/components/AbsenceDays';
import { AbsenceSheet } from '@/components/forms/AbsenceSheet';
import { AttendanceSheet, type AttendanceDraft } from '@/components/forms/AttendanceSheet';
import { CourseSheet, type CourseDraft } from '@/components/forms/CourseSheet';
import { FinalSheet, type FinalDraft } from '@/components/forms/FinalSheet';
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
import { useCourse } from '@/hooks/useTermData';
import { absenceStatus } from '@/lib/attendance';
import { confirmDelete } from '@/lib/confirm';
import { WEEKDAY_SHORT } from '@/lib/dates';
import { planResult } from '@/lib/finalGrade';
import { repeatedCourses } from '@/lib/overallGpa';
import { describeContents } from '@/lib/termScope';
import { WEEKDAYS } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

export default function CourseScreen() {
  const c = useColors();
  const router = useRouter();
  const { id: param } = useLocalSearchParams<{ id?: string }>();
  const now = useClock(60000);
  const course = useCourse(Number(param));
  const older = useCourse(course?.repeatsId);
  const terms = useAppStore((state) => state.terms);
  const activeTermId = useAppStore((state) => state.activeTermId);
  const allSlots = useAppStore((state) => state.slots);
  const allAbsences = useAppStore((state) => state.absences);
  const finalPlans = useAppStore((state) => state.finalPlans);
  const courses = useAppStore((state) => state.courses);
  const repeats = useAppStore((state) => state.calc.repeats);
  const notes = useAppStore((state) => state.notes);
  const reminders = useAppStore((state) => state.reminders);
  const removeCourse = useAppStore((state) => state.removeCourse);
  const courseSheet = useSheet<CourseDraft>();
  const finalSheet = useSheet<FinalDraft>();
  const noteSheet = useSheet<NoteDraft>();
  const reminderSheet = useSheet<ReminderDraft>();
  const absenceSheet = useSheet<number>();
  const attendanceSheet = useSheet<AttendanceDraft>();
  const [leaving, setLeaving] = useState(false);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const toggle = (key: string) => setOpenKey((last) => (last === key ? null : key));

  const header = (
    <View style={{ flexDirection: 'row', paddingHorizontal: 10, paddingTop: 8 }}>
      <RoundButton icon="chevron-back" label="Geri" onPress={() => router.back()} />
    </View>
  );

  if (!course) {
    // Silinen dersin sayfası kapanırken boş kalır.
    if (leaving) return <Page header={header}>{null}</Page>;
    return (
      <Page header={header}>
        <View style={{ paddingHorizontal: PAGE_PADDING }}>
          <Empty
            title="Bu derse ait kayıt kalmadı"
            action="Ana sayfaya dön"
            onAction={() => router.dismissTo('/(tabs)')}
          />
        </View>
      </Page>
    );
  }

  const { id: courseId, name, letter, credits, absenceLimit } = course;
  // Hesap ve Program sekmeleri yalnızca etkin dönemi gösterir; arşivdeki ders burada düzenlenir.
  const archived = course.termId !== activeTermId;
  const termName = (id: number) => terms.find((term) => term.id === id)?.name ?? '';
  const mine = (item: { courseId: number | null }) => item.courseId === courseId;
  const slots = allSlots
    .filter(mine)
    .sort((a, b) => WEEKDAYS.indexOf(a.weekday) - WEEKDAYS.indexOf(b.weekday) || a.startTime.localeCompare(b.startTime));
  const missed = allAbsences.filter(mine);
  const plan = finalPlans.find(mine);
  const final = plan ? planResult(plan) : null;
  const courseNotes = notes
    .filter(mine)
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.localeCompare(a.createdAt));
  const courseReminders = reminders
    .filter(mine)
    .sort((a, b) => Number(a.done) - Number(b.done) || a.dueAt.localeCompare(b.dueAt));

  // Açık sekmelere dönülür; `navigate` onların ikinci bir kopyasını açardı.
  const calculator = (tab: 'ortalama' | 'final', adding: boolean) =>
    router.dismissTo({
      pathname: '/(tabs)/calculator',
      params: { tab, istek: String(Date.now()), ders: adding ? courseId : '' },
    });
  const remove = () => {
    const contents = describeContents([courseId], useAppStore.getState());
    confirmDelete(
      'Ders silinsin mi?',
      contents ? `${name} ile birlikte ${contents} silinecek. Geri alınamaz.` : name,
      () => {
        setLeaving(true);
        router.back();
        return removeCourse(courseId);
      }
    );
  };
  const replacement = repeatedCourses(courses, terms, repeats).find(({ dropped }) => dropped.includes(course))?.counted;
  const facts = [
    older ? `${termName(older.termId)} dersinin tekrarı` : null,
    [letter ? `Harf notu ${letter}` : null, credits === null ? null : `${credits} AKTS`].filter(Boolean).join(', '),
    replacement ? `Genel ortalamada ${termName(replacement.termId)} notu (${replacement.letter}) sayılıyor` : null,
    final ? (final.requiredFinal <= 0 ? 'Final olmadan da geçiyorsun' : `Finalden gereken ${final.requiredFinal}`) : null,
  ].filter(Boolean);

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
          {archived ? <Text style={[type.smallStrong, { color: c.muted }]}>{termName(course.termId)}</Text> : null}
          {facts.map((fact) => (
            <Text key={fact} style={[type.small, { color: c.muted }]}>
              {fact}
            </Text>
          ))}
        </View>
        <Actions>
          <SoftButton label="Not yaz" onPress={() => noteSheet.show({ courseId })} />
          <SoftButton label="Devamsızlık ekle" onPress={() => absenceSheet.show(courseId)} />
          <SoftButton label="Sınav ya da ödev ekle" onPress={() => reminderSheet.show({ courseId })} />
          {archived ? null : (
            <SoftButton label={letter ? 'Ortalamada aç' : 'Harf notu ekle'} onPress={() => calculator('ortalama', !letter)} />
          )}
          <SoftButton
            label={plan ? 'Final hesabını aç' : 'Final hesapla'}
            onPress={() => (archived ? finalSheet.show({ courseId }) : calculator('final', !plan))}
          />
          <SoftButton label="Dersi düzenle" onPress={() => courseSheet.show({ item: course })} />
          <SoftButton label="Dersi sil" danger onPress={remove} />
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
                onPress={
                  archived
                    ? undefined
                    : () =>
                        router.dismissTo({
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

        {missed.length > 0 || absenceLimit !== null ? (
          <>
            {heading('b-devamsizlik', 'Devamsızlık')}
            <LineRow id="devamsizlik" height={62}>
              <LineItem
                size="small"
                title={missed.length > 0 ? `${missed.length} devamsızlık` : 'Devamsızlık yok'}
                detail={absenceLimit === null ? undefined : absenceStatus(absenceLimit, missed.length)}
                open={openKey === 'devamsizlik'}
                onPress={() => toggle('devamsizlik')}>
                {missed.length > 0 ? <AbsenceDays course={course} missed={missed} /> : null}
                <Actions>
                  <SoftButton
                    label={absenceLimit === null ? 'Devamsızlık hakkını yaz' : 'Hakkı düzenle'}
                    onPress={() => attendanceSheet.show({ courseId })}
                  />
                </Actions>
              </LineItem>
            </LineRow>
          </>
        ) : null}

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

      <CourseSheet sheet={courseSheet} />
      <FinalSheet sheet={finalSheet} onSaved={() => {}} />
      <NoteSheet sheet={noteSheet} />
      <ReminderSheet sheet={reminderSheet} />
      <AbsenceSheet sheet={absenceSheet} />
      <AttendanceSheet sheet={attendanceSheet} />
    </Page>
  );
}
