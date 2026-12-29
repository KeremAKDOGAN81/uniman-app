import { useMemo, useState } from 'react';

import { CourseField } from '@/components/forms/CourseField';
import { TimeFields, useOpenTime } from '@/components/forms/TimeFields';
import { SaveButton, Sheet, type SheetHandle } from '@/components/Sheet';
import { ChipRow, Field, Labelled } from '@/components/ui';
import { EARLY_REMINDERS, REMINDER_KINDS } from '@/constants/options';
import { useCourse } from '@/hooks/useTermData';
import { ask } from '@/lib/ask';
import { offerRepeat, resolveCourse, type CourseChoice } from '@/lib/courseChoice';
import { comingDateInputs, formatDay, padTime, parseLocalDateTime, toDateInput } from '@/lib/dates';
import { hapticSuccess } from '@/lib/haptics';
import { pickDay, reminderDays, savedDay, typeDay } from '@/lib/reminderDay';
import { followUpReminder } from '@/lib/reminderFollowUp';
import { useToast } from '@/lib/toast';
import type { Reminder, ReminderKind, ReminderLeadHours } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

export type ReminderDraft = { courseId?: number; item?: Reminder };

export function ReminderSheet({ sheet }: { sheet: SheetHandle<ReminderDraft> }) {
  return (
    <Sheet sheet={sheet} title={sheet.value?.item ? 'Hatırlatmayı düzenle' : 'Sınav ya da ödev ekle'}>
      <ReminderForm draft={sheet.value ?? {}} close={sheet.close} />
    </Sheet>
  );
}

function ReminderForm({
  draft: { courseId: startCourseId, item },
  close,
}: {
  draft: ReminderDraft;
  close: SheetHandle<ReminderDraft>['close'];
}) {
  const addReminder = useAppStore((state) => state.addReminder);
  const updateReminder = useAppStore((state) => state.updateReminder);
  const toast = useToast((state) => state.show);
  const due = item ? new Date(item.dueAt) : null;
  const [kind, setKind] = useState<ReminderKind>(item?.kind ?? 'sinav');
  const [title, setTitle] = useState(item?.title ?? '');
  const activeTermId = useAppStore((state) => state.activeTermId);
  const course = useCourse(item ? item.courseId : startCourseId);
  const [choice, setChoice] = useState<CourseChoice>({ courseId: course?.id ?? null, name: course?.name ?? '' });
  const [date, setDate] = useState(() => (due ? savedDay(toDateInput(due)) : pickDay(comingDateInputs()[1])));
  const [time, setTime] = useState(due ? `${due.getHours()}:${due.getMinutes()}` : '09:00');
  const [openTime, setOpenTime] = useOpenTime();
  const [leadHours, setLeadHours] = useState<ReminderLeadHours>(item?.leadHours ?? 24);

  const days = useMemo(
    () =>
      reminderDays(item ? toDateInput(new Date(item.dueAt)) : null).map((value) => ({
        key: value,
        label: formatDay(value),
      })),
    [item]
  );

  const save = async () => {
    if (!title.trim()) {
      ask('Başlık boş', 'Sınavın ya da ödevin adını yaz.');
      return;
    }
    const dueAt = date.day && parseLocalDateTime(date.day, padTime(time));
    if (!dueAt) {
      ask('Tarih anlaşılmadı', 'Listeden bir gün seç ya da tarihi 31.05.2027 biçiminde yaz.');
      return;
    }
    const future = dueAt.getTime() > Date.now();
    if (!item && !future) {
      ask('Zamanı geçmiş', 'İleri bir gün ya da saat seç.');
      return;
    }
    const { courseId, repeats } = await resolveCourse(choice);
    const input = { courseId, title: title.trim(), kind, dueAt, leadHours };
    const { notifications } = item ? await updateReminder(item.id, input) : await addReminder(input);
    hapticSuccess();
    toast(item ? 'Hatırlatma güncellendi' : 'Hatırlatma eklendi');
    close(() => {
      offerRepeat(courseId, repeats);
      if (future) void followUpReminder(notifications);
    });
  };

  return (
    <>
      <ChipRow options={REMINDER_KINDS} value={kind} onChange={setKind} />
      <Field
        label="Başlık"
        value={title}
        onChangeText={setTitle}
        placeholder={kind === 'sinav' ? 'Olasılık vizesi' : 'Proje teslimi'}
      />
      <CourseField
        label="Ders (isteğe bağlı)"
        value={choice}
        onChange={setChoice}
        termId={course?.termId ?? activeTermId}
        allowNew={!item}
        optional
      />
      <Labelled label="Gün">
        <ChipRow options={days} value={date.day} onChange={(day) => setDate(pickDay(day))} />
      </Labelled>
      <Field
        label="Listede yoksa tarihi yaz"
        value={date.typed}
        onChangeText={(text) => setDate(typeDay(text))}
        keyboardType="number-pad"
        placeholder="31.05.2027"
      />
      <TimeFields fields={[{ id: 'saat', label: 'Saat', value: time, onChange: setTime }]} open={openTime} onOpen={setOpenTime} />
      <Labelled label="Erken haber ver">
        <ChipRow options={EARLY_REMINDERS} value={leadHours} onChange={setLeadHours} />
      </Labelled>
      <SaveButton label={item ? 'Değişiklikleri kaydet' : 'Hatırlatmayı ekle'} onSave={save} />
    </>
  );
}
