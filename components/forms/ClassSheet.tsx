import { useContext, useState } from 'react';

import { CourseField } from '@/components/forms/CourseField';
import { TimeFields } from '@/components/forms/TimeFields';
import { SaveButton, Sheet, type SheetHandle } from '@/components/Sheet';
import { SheetFormContext } from '@/components/sheetForm';
import { ChipRow, Field, Labelled } from '@/components/ui';
import { CLASS_REMINDERS } from '@/constants/options';
import { useCourse, useSchedule } from '@/hooks/useTermData';
import { ask } from '@/lib/ask';
import { clashingClasses, clashMessage, type ClassTime } from '@/lib/classForm';
import { offerRepeat, resolveCourse, type CourseChoice } from '@/lib/courseChoice';
import { minutesFromClock, padTime } from '@/lib/dates';
import { followUpReminder } from '@/lib/reminderFollowUp';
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

export function ClassSheet({ sheet, onSaved }: { sheet: SheetHandle<ClassDraft>; onSaved: (day: Weekday) => void }) {
  return (
    <Sheet sheet={sheet} title={sheet.value?.item ? 'Ders saatini düzenle' : 'Ders ekle'}>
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
  const activeTermId = useAppStore((state) => state.activeTermId);
  const termId = useCourse(item?.courseId)?.termId ?? activeTermId;
  const schedule = useSchedule(termId);
  const addScheduleItem = useAppStore((state) => state.addScheduleItem);
  const updateScheduleItem = useAppStore((state) => state.updateScheduleItem);
  const toast = useToast((state) => state.show);
  const { whileSaving } = useContext(SheetFormContext);
  const [choice, setChoice] = useState<CourseChoice>({ courseId: item?.courseId ?? null, name: item?.title ?? '' });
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
    if (choice.courseId === null && !choice.name.trim()) {
      ask('Ders adı boş', 'Dersin adını yaz.');
      return;
    }
    const time = { weekday: day, startTime: padTime(startTime), endTime: padTime(endTime) };
    if ((minutesFromClock(time.endTime) ?? 0) <= (minutesFromClock(time.startTime) ?? 0)) {
      ask('Saatler uyuşmuyor', 'Bitiş saati başlangıçtan sonra olmalı.');
      return;
    }
    const clashes = clashingClasses([time], schedule, item?.id);
    if (clashes.length > 0) {
      ask('Saatler çakışıyor', clashMessage(clashes), [
        { text: 'Vazgeç', style: 'cancel' },
        { text: item ? 'Yine de kaydet' : 'Yine de ekle', onPress: () => void whileSaving(() => write(time)) },
      ]);
      return;
    }
    await write(time);
  };

  const write = async (time: ClassTime) => {
    const { courseId, repeats } = await resolveCourse(choice);
    if (courseId === null) return;
    const input = {
      courseId,
      ...time,
      room: room.trim(),
      remindHours,
    };
    const { notifications } = item ? await updateScheduleItem(item.id, input) : await addScheduleItem(input);
    toast(item ? 'Ders saati güncellendi' : 'Ders eklendi');
    onSaved(day);
    close(() => {
      offerRepeat(courseId, repeats);
      if (remindHours > 0) void followUpReminder(notifications);
    });
  };

  return (
    <>
      <CourseField value={choice} onChange={setChoice} termId={termId} allowNew={!item} />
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
      <SaveButton label={item ? 'Değişiklikleri kaydet' : 'Dersi ekle'} onSave={save} />
    </>
  );
}
