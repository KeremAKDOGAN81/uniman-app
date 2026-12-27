import { useState } from 'react';
import { router } from 'expo-router';

import { CourseField } from '@/components/forms/CourseField';
import { TimeFields } from '@/components/forms/TimeFields';
import { Sheet, type SheetHandle } from '@/components/Sheet';
import { ChipRow, Field, Labelled, PrimaryButton } from '@/components/ui';
import { CLASS_REMINDERS } from '@/constants/options';
import { ask } from '@/lib/ask';
import { hasAttendanceForName, hasGradeForName } from '@/lib/courseCatalog';
import { minutesFromClock, padTime } from '@/lib/dates';
import { hapticSuccess } from '@/lib/haptics';
import { warnNotificationsOff } from '@/lib/notifyWarning';
import { offerCourseRename } from '@/lib/offerCourseRename';
import { useToast } from '@/lib/toast';
import { WEEKDAYS, type RemindHours, type ScheduleItem, type Weekday } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

/** Yeni ders için gün, düzenleme için kayıt. */
export type ClassDraft = { weekday: Weekday; item?: ScheduleItem };

const DAY_OPTIONS = WEEKDAYS.map((day) => ({ key: day, label: day }));

function clock(minutes: number): string {
  const capped = Math.min(minutes, 23 * 60 + 55);
  return `${String(Math.floor(capped / 60)).padStart(2, '0')}:${String(capped % 60).padStart(2, '0')}`;
}

/** Programa yeni eklenen dersi devamsızlık ve AGNO'ya da almayı önerir. */
function offerCourseLinks(courseName: string): void {
  const { attendance, courses, ensureAttendanceForCourse } = useAppStore.getState();
  const links: { text: string; onPress: () => void }[] = [];
  if (!hasAttendanceForName(courseName, attendance)) {
    links.push({
      text: 'Devamsızlığa ekle',
      onPress: () => void ensureAttendanceForCourse(courseName).then(() => hapticSuccess()),
    });
  }
  if (!hasGradeForName(courseName, courses)) {
    links.push({
      text: "AGNO'ya ekle",
      // Not bilinmeden kayıt açılmaz; harf notu AGNO formunda seçilir.
      onPress: () =>
        router.navigate({
          pathname: '/(tabs)/calculator',
          params: { tab: 'agno', ders: courseName, istek: String(Date.now()) },
        }),
    });
  }
  if (links.length === 0) return;
  ask(courseName, 'Bu dersi başka nerede takip etmek istersin?', [
    ...links,
    { text: 'Şimdi değil', style: 'cancel' },
  ]);
}

export function ClassSheet({ sheet, onSaved }: { sheet: SheetHandle<ClassDraft>; onSaved: (day: Weekday) => void }) {
  return (
    <Sheet sheet={sheet} title={sheet.value?.item ? 'Dersi düzenle' : 'Ders ekle'}>
      {sheet.value ? <ClassForm draft={sheet.value} close={sheet.close} onSaved={onSaved} /> : null}
    </Sheet>
  );
}

function ClassForm({
  draft: { weekday, item },
  close,
  onSaved,
}: {
  draft: ClassDraft;
  close: SheetHandle<ClassDraft>['close'];
  onSaved: (day: Weekday) => void;
}) {
  const schedule = useAppStore((state) => state.schedule);
  const addScheduleItem = useAppStore((state) => state.addScheduleItem);
  const updateScheduleItem = useAppStore((state) => state.updateScheduleItem);
  const toast = useToast((state) => state.show);
  const [title, setTitle] = useState(item?.title ?? '');
  const [day, setDay] = useState<Weekday>(item?.weekday ?? weekday);
  const [startTime, setStartTime] = useState(item?.startTime ?? '09:00');
  const [endTime, setEndTime] = useState(item?.endTime ?? '09:50');
  const [room, setRoom] = useState(item?.room ?? '');
  const [remindHours, setRemindHours] = useState<RemindHours>(item?.remindHours ?? 0);

  const moveStart = (next: string) => {
    const from = minutesFromClock(startTime);
    const until = minutesFromClock(endTime);
    const start = minutesFromClock(next);
    setStartTime(next);
    // Ders kaydırılınca süresi değişmez.
    if (from !== null && until !== null && start !== null && until > from) setEndTime(clock(start + until - from));
  };

  const save = async () => {
    const name = title.trim();
    if (!name) {
      ask('Ders adı boş', 'Dersin adını yaz.');
      return;
    }
    const start = minutesFromClock(padTime(startTime)) ?? 0;
    const end = minutesFromClock(padTime(endTime)) ?? 0;
    if (end <= start) {
      ask('Saatler uyuşmuyor', 'Bitiş saati başlangıçtan sonra olmalı.');
      return;
    }
    const clash = schedule.find((other) => {
      if (other.weekday !== day || other.id === item?.id) return false;
      const otherStart = minutesFromClock(other.startTime);
      const otherEnd = minutesFromClock(other.endTime);
      return otherStart !== null && otherEnd !== null && start < otherEnd && otherStart < end;
    });
    if (clash) {
      ask('Saatler çakışıyor', `${day} ${clash.startTime}–${clash.endTime} arasında ${clash.title} var.`);
      return;
    }
    const input = {
      weekday: day,
      title: name,
      startTime: padTime(startTime),
      endTime: padTime(endTime),
      room: room.trim(),
      remindHours,
    };
    const { notified } = item ? await updateScheduleItem(item.id, input) : await addScheduleItem(input);
    toast(item ? 'Ders güncellendi' : 'Ders eklendi');
    onSaved(day);
    close(() => {
      if (item) offerCourseRename(item.title, name);
      else offerCourseLinks(name);
      if (remindHours > 0 && !notified) warnNotificationsOff();
    });
  };

  return (
    <>
      <CourseField value={title} onChange={setTitle} />
      <Labelled label="Gün">
        <ChipRow options={DAY_OPTIONS} value={day} onChange={setDay} />
      </Labelled>
      <TimeFields
        fields={[
          { label: 'Başlangıç', value: startTime, onChange: moveStart },
          { label: 'Bitiş', value: endTime, onChange: setEndTime },
        ]}
      />
      <Field label="Sınıf (isteğe bağlı)" value={room} onChangeText={setRoom} placeholder="B-204" />
      <Labelled label="Hatırlatma">
        <ChipRow options={CLASS_REMINDERS} value={remindHours} onChange={setRemindHours} />
      </Labelled>
      <PrimaryButton label={item ? 'Değişiklikleri kaydet' : 'Dersi ekle'} onPress={() => void save()} />
    </>
  );
}
