import { useContext, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { CourseField } from '@/components/forms/CourseField';
import { TimeFields, useOpenTime } from '@/components/forms/TimeFields';
import { SaveButton, Sheet, type SheetHandle } from '@/components/Sheet';
import { SheetFormContext } from '@/components/sheetForm';
import { ChipRow, Field, Labelled, RoundButton, SoftButton, useColors } from '@/components/ui';
import { CLASS_REMINDERS } from '@/constants/options';
import { type } from '@/constants/typography';
import { useCourse, useSchedule } from '@/hooks/useTermData';
import { ask } from '@/lib/ask';
import {
  addedMessage,
  clashingClasses,
  clashMessage,
  moveStart,
  nextClassTime,
  nextFreeDay,
  overlapEachOther,
  type ClassTime,
} from '@/lib/classForm';
import { offerRepeat, resolveCourse, type CourseChoice } from '@/lib/courseChoice';
import { minutesFromClock, padTime } from '@/lib/dates';
import { followUpDue, followUpReminder } from '@/lib/reminderFollowUp';
import { useToast } from '@/lib/toast';
import { WEEKDAYS, type RemindMinutes, type ScheduleItem, type Weekday } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

/** Yeni ders için gün, düzenleme için kayıt. */
export type ClassDraft = { weekday: Weekday; item?: ScheduleItem; previous?: PreviousClass };

/** "Bir ders daha" ile gelinen formda az önce eklenen ders. */
type PreviousClass = {
  message: string;
  remindMinutes: RemindMinutes;
  /** Bildirimlerin durumuna en son bakılan hatırlatma, bakılmadıysa 0; art arda eklerken tekrar sorulmaz. */
  followedUp: RemindMinutes;
};

/** Formdaki bir gün. Saatine dokunulmadıysa `time` null'dur, önerilen saat günle birlikte değişir. */
type Slot = { id: number; weekday: Weekday; time: Omit<ClassTime, 'weekday'> | null; room: string };

const DAY_OPTIONS = WEEKDAYS.map((day) => ({ key: day, label: day }));

export function ClassSheet({ sheet, onSaved }: { sheet: SheetHandle<ClassDraft>; onSaved: (day: Weekday) => void }) {
  return (
    <Sheet sheet={sheet} title={sheet.value?.item ? 'Ders saatini düzenle' : 'Ders ekle'}>
      {sheet.value ? (
        <ClassForm draft={sheet.value} show={sheet.show} close={sheet.close} onSaved={onSaved} />
      ) : null}
    </Sheet>
  );
}

function ClassForm({
  draft: { weekday, item, previous },
  show,
  close,
  onSaved,
}: {
  draft: ClassDraft;
  show: SheetHandle<ClassDraft>['show'];
  close: SheetHandle<ClassDraft>['close'];
  onSaved: (day: Weekday) => void;
}) {
  const c = useColors();
  const activeTermId = useAppStore((state) => state.activeTermId);
  const termId = useCourse(item?.courseId)?.termId ?? activeTermId;
  const schedule = useSchedule(termId);
  // Önerilen saat form açılırkenki programdan gelir; kaydedilen ders sayfa kapanırken öneriyi ilerletmesin.
  const [planned] = useState(schedule);
  const addScheduleItems = useAppStore((state) => state.addScheduleItems);
  const updateScheduleItem = useAppStore((state) => state.updateScheduleItem);
  const toast = useToast((state) => state.show);
  const { markEdited, whileSaving } = useContext(SheetFormContext);
  const [choice, setChoice] = useState<CourseChoice>({ courseId: item?.courseId ?? null, name: item?.title ?? '' });
  const [slots, setSlots] = useState<Slot[]>([
    { id: 0, weekday: item?.weekday ?? weekday, time: item ?? null, room: item?.room ?? '' },
  ]);
  const [openTime, setOpenTime] = useOpenTime();
  const [remindMinutes, setRemindMinutes] = useState<RemindMinutes>(item?.remindMinutes ?? previous?.remindMinutes ?? 0);

  const change = (id: number, part: Partial<Slot>) =>
    setSlots((all) => all.map((slot) => (slot.id === id ? { ...slot, ...part } : slot)));
  const timeOf = ({ weekday: day, time }: Slot) => {
    const { startTime, endTime } = time ?? nextClassTime(planned, day);
    return { startTime, endTime };
  };
  const freeDay = item ? null : nextFreeDay(slots.map((slot) => slot.weekday));

  const addDay = (day: Weekday) => {
    const last = slots[slots.length - 1];
    markEdited();
    setOpenTime(null);
    setSlots([...slots, { id: last.id + 1, weekday: day, time: timeOf(last), room: last.room }]);
  };

  const save = async (another: boolean) => {
    if (choice.courseId === null && !choice.name.trim()) {
      ask('Ders adı boş', 'Dersin adını yaz.');
      return;
    }
    const times = slots.map((slot): ClassTime => {
      const { startTime, endTime } = timeOf(slot);
      return { weekday: slot.weekday, startTime: padTime(startTime), endTime: padTime(endTime) };
    });
    if (times.some((time) => (minutesFromClock(time.endTime) ?? 0) <= (minutesFromClock(time.startTime) ?? 0))) {
      ask('Saatler uyuşmuyor', 'Bitiş saati başlangıçtan sonra olmalı.');
      return;
    }
    if (overlapEachOther(times)) {
      ask('Aynı saat iki kez yazılmış', 'Eklediğin günlerden biri diğeriyle çakışıyor. Gününü ya da saatini değiştir.');
      return;
    }
    const clashes = clashingClasses(times, schedule, item?.id);
    if (clashes.length > 0) {
      ask('Saatler çakışıyor', clashMessage(clashes), [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: item ? 'Yine de kaydet' : 'Yine de ekle',
          onPress: () => void whileSaving(() => write(times, another)),
        },
      ]);
      return;
    }
    await write(times, another);
  };

  const write = async (times: ClassTime[], another: boolean) => {
    const { courseId, repeats } = await resolveCourse(choice);
    if (courseId === null) return;
    const inputs = times.map((time, index) => ({ courseId, ...time, room: slots[index].room.trim(), remindMinutes }));
    const { notifications } = item ? await updateScheduleItem(item.id, inputs[0]) : await addScheduleItems(inputs);
    const followedUp = previous?.followedUp ?? 0;
    const due = followUpDue(followedUp, remindMinutes);
    const followUp = () => {
      offerRepeat(courseId, repeats);
      if (due) void followUpReminder(notifications, remindMinutes);
    };
    onSaved(times[0].weekday);
    if (another) {
      // Bilgi satırı sayfanın arkasında kalırdı; eklenen ders yeni formun başında yazar.
      show({
        weekday: times[0].weekday,
        previous: {
          message: addedMessage(choice.name.trim(), times),
          remindMinutes,
          followedUp: due ? remindMinutes : followedUp,
        },
      });
      followUp();
      return;
    }
    toast(item ? 'Ders saati güncellendi' : 'Ders eklendi');
    close(followUp);
  };

  return (
    <>
      {previous ? (
        <Text accessibilityLiveRegion="polite" style={[type.smallStrong, { color: c.accent }]}>
          {previous.message}
        </Text>
      ) : null}
      <CourseField
        value={choice}
        onChange={(next) => {
          setOpenTime(null);
          setChoice(next);
        }}
        termId={termId}
        allowNew={!item}
      />
      {slots.map((slot, index) => {
        const time = timeOf(slot);
        return (
          <View key={slot.id} style={index > 0 ? [styles.extra, { borderColor: c.line }] : styles.slot}>
            <Labelled label={index === 0 ? 'Gün' : `${index + 1}. gün`}>
              <ChipRow
                options={DAY_OPTIONS}
                value={slot.weekday}
                onChange={(next) => {
                  setOpenTime(null);
                  change(slot.id, { weekday: next });
                }}
              />
            </Labelled>
            <TimeFields
              fields={[
                {
                  id: `${slot.id}-baslangic`,
                  label: 'Başlangıç',
                  value: time.startTime,
                  onChange: (next) => change(slot.id, { time: moveStart(time, next) }),
                },
                {
                  id: `${slot.id}-bitis`,
                  label: 'Bitiş',
                  value: time.endTime,
                  onChange: (next) => change(slot.id, { time: { ...time, endTime: next } }),
                },
              ]}
              open={openTime}
              onOpen={setOpenTime}
            />
            <View style={styles.roomRow}>
              <View style={{ flex: 1 }}>
                <Field
                  label="Sınıf (isteğe bağlı)"
                  value={slot.room}
                  onChangeText={(room) => change(slot.id, { room })}
                  placeholder="B-204"
                />
              </View>
              {index > 0 ? (
                <RoundButton
                  icon="trash-outline"
                  label={`${index + 1}. günü kaldır`}
                  onPress={() => setSlots((all) => all.filter((other) => other.id !== slot.id))}
                />
              ) : null}
            </View>
          </View>
        );
      })}
      {freeDay ? (
        <View style={{ flexDirection: 'row' }}>
          <SoftButton label="Başka gün de ekle" onPress={() => addDay(freeDay)} />
        </View>
      ) : null}
      <Labelled label="Hatırlatma">
        <ChipRow options={CLASS_REMINDERS} value={remindMinutes} onChange={setRemindMinutes} />
      </Labelled>
      <SaveButton
        label={item ? 'Değişiklikleri kaydet' : 'Dersi ekle'}
        onSave={() => save(false)}
        second={item ? undefined : { label: 'Kaydet, bir ders daha', onSave: () => save(true) }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  slot: { gap: 18 },
  extra: { gap: 18, borderTopWidth: 1, paddingTop: 18 },
  roomRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
});
