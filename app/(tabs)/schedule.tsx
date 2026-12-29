import { Fragment, useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { ClassSheet, type ClassDraft } from '@/components/forms/ClassSheet';
import { DayRows, LineItem } from '@/components/line/DayRows';
import { LineBoard, LineRow, type LineMarker } from '@/components/line/LineBoard';
import { Page, PageHeader } from '@/components/Page';
import { useSheet } from '@/components/Sheet';
import {
  Actions,
  ChipRow,
  Empty,
  PAGE_PADDING,
  Press,
  RoundButton,
  SoftButton,
  Strip,
  useColors,
} from '@/components/ui';
import { CLASS_REMINDERS } from '@/constants/options';
import { type } from '@/constants/typography';
import { useClock } from '@/hooks/useClock';
import { useCalendar, useSchedule } from '@/hooks/useTermData';
import { dayNote, isClassTime } from '@/lib/calendar';
import { confirmDelete } from '@/lib/confirm';
import { comingWeek, todayWeekday } from '@/lib/dates';
import { buildDayLine, type DayLine } from '@/lib/dayLine';
import type { RowDirection } from '@/lib/motion';
import { followUpReminder } from '@/lib/reminderFollowUp';
import { shareSchedule } from '@/lib/shareSchedule';
import { WEEKDAYS, type RemindMinutes, type ScheduleItem, type Weekday } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

function markerFor(line: DayLine, day: Weekday, label: string): LineMarker | null {
  const { rows, marker } = line;
  if (marker === null || rows.length === 0) return null;
  if (marker === 'before') return { from: rows[0].key, offset: -10, label };
  if (marker === 'after') return { from: `son-${day}`, label };
  const at = rows.findIndex((row) => row.key === marker.row);
  return { from: marker.row, to: rows[at + 1]?.key ?? `son-${day}`, ratio: marker.ratio, label };
}

export default function ScheduleScreen() {
  const c = useColors();
  const router = useRouter();
  const params = useLocalSearchParams<{ gun?: Weekday; ekle?: string; istek?: string }>();
  const now = useClock(15000);
  const schedule = useSchedule();
  const calendar = useCalendar();
  const removeScheduleItem = useAppStore((state) => state.removeScheduleItem);
  const setClassReminder = useAppStore((state) => state.setClassReminder);
  const sheet = useSheet<ClassDraft>();
  const { show } = sheet;

  const today = todayWeekday(now) ?? 'Pazartesi';
  /** Boşken bugün gösterilir; açık bırakılan ekran gün değişince yeni güne geçer. */
  const [picked, setPicked] = useState<Weekday | null>(null);
  const day = picked ?? today;
  const [direction, setDirection] = useState<RowDirection>('down');
  const [week, setWeek] = useState(false);
  const [openKey, setOpenKey] = useState<string | null>(null);

  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const isOff = (date: Date) => {
    const note = dayNote(date, calendar);
    return note !== null && note.kind !== 'half';
  };
  // Yapılmayan ders sürüyormuş gibi görünmesin; işaret de konmaz.
  const running = isClassTime(now, schedule, calendar) ? now : null;
  const lines = useMemo(
    () =>
      Object.fromEntries(
        WEEKDAYS.map((name) => [
          name,
          buildDayLine(
            schedule.filter((item) => item.weekday === name),
            name === today ? running : null
          ),
        ])
      ) as Record<Weekday, DayLine>,
    [schedule, today, running]
  );
  const strip = comingWeek(now);
  const selected = strip.find((item) => item.key === day);
  const note = !week && selected ? dayNote(selected.date, calendar) : null;

  const selectDay = (next: Weekday) => {
    const order = strip.map((item) => item.key);
    setDirection(order.indexOf(next) >= order.indexOf(day) ? 'down' : 'up');
    setPicked(next === today ? null : next);
    setWeek(false);
    setOpenKey(null);
  };

  useEffect(() => {
    if (params.gun && WEEKDAYS.includes(params.gun)) {
      setPicked(params.gun === (todayWeekday() ?? 'Pazartesi') ? null : params.gun);
      setWeek(false);
      setOpenKey(null);
    }
  }, [params.gun, params.istek]);

  useEffect(() => {
    if (params.ekle) show({ weekday: todayWeekday() ?? 'Pazartesi' });
  }, [params.ekle, show]);

  const changeReminder = async (item: ScheduleItem, minutes: RemindMinutes) => {
    const { notifications } = await setClassReminder(item.id, minutes);
    if (minutes > 0) void followUpReminder(notifications, minutes);
  };

  const rows = (name: Weekday, scale: number, startIndex: number) => (
    <DayRows
      line={lines[name]}
      scale={scale}
      direction={direction}
      startIndex={startIndex}
      openKey={openKey}
      onToggle={(key) => setOpenKey((last) => (last === key ? null : key))}>
      {(item) => (
        <>
          <ChipRow
            bleedLeft={false}
            options={CLASS_REMINDERS}
            value={item.remindMinutes}
            onChange={(minutes) => void changeReminder(item, minutes)}
          />
          <Actions>
            <SoftButton label="Düzenle" onPress={() => show({ weekday: item.weekday, item })} />
            <SoftButton
              label="Dersi aç"
              onPress={() => router.push({ pathname: '/course', params: { id: item.courseId } })}
            />
            <SoftButton
              label="Sil"
              danger
              onPress={() =>
                confirmDelete(
                  'Bu ders saati silinsin mi?',
                  `${item.title}, ${item.weekday} ${item.startTime}`,
                  () => removeScheduleItem(item.id)
                )
              }
            />
          </Actions>
        </>
      )}
    </DayRows>
  );

  const end = (name: Weekday, height: number, index: number, line: boolean) =>
    lines[name].endTime ? (
      <LineRow
        key={`son-${name}`}
        id={`son-${name}`}
        left={lines[name].endTime ?? undefined}
        height={height}
        index={index}
        line={line}
        direction={direction}
      />
    ) : null;

  const dayLine = lines[day];
  const empty = !week && dayLine.rows.length === 0;
  const marked = week || day === today ? markerFor(lines[today], today, time) : null;
  const fill = marked && lines[today].marker !== 'before' ? { from: lines[today].rows[0].key } : undefined;

  return (
    <Page
      header={
        <PageHeader
          title="Program"
          actions={
            <>
              {schedule.length > 0 ? (
                <>
                  <SoftButton
                    label={week ? 'Gün' : 'Hafta'}
                    onPress={() => {
                      setWeek(!week);
                      setOpenKey(null);
                    }}
                  />
                  <RoundButton icon="share-outline" label="Programı paylaş" onPress={() => void shareSchedule(schedule)} />
                </>
              ) : null}
              <RoundButton icon="add" filled={!empty} label="Ders ekle" onPress={() => show({ weekday: day })} />
            </>
          }>
          {week ? null : (
            <View style={{ marginTop: 10 }}>
              <Strip
                items={strip.map((item) => ({
                  key: item.key,
                  label: item.label,
                  number: item.dayNum,
                  quiet: lines[item.key].rows.length === 0 || isOff(item.date),
                  accessibilityLabel: `${item.key} ${item.dayNum}`,
                }))}
                value={day}
                onChange={selectDay}
              />
            </View>
          )}
        </PageHeader>
      }>
      {note && schedule.length > 0 ? (
        <Text style={[type.small, { color: c.muted, paddingHorizontal: PAGE_PADDING, paddingBottom: empty ? 0 : 22 }]}>
          {note.kind === 'holiday' || note.kind === 'half' ? `${note.title}: ${note.detail}` : `${note.title}. ${note.detail}`}
        </Text>
      ) : null}
      {empty ? (
        <View key={day} style={{ paddingHorizontal: PAGE_PADDING, paddingTop: 22 }}>
          <Empty
            title={schedule.length === 0 ? 'Programın boş' : `${day} günü ders yok`}
            body={schedule.length === 0 ? 'İlk dersini ekle, haftan burada görünsün.' : undefined}
            action="Ders ekle"
            onAction={() => show({ weekday: day })}
          />
        </View>
      ) : (
        <LineBoard key={week ? 'hafta' : 'gun'} marker={marked} fill={fill}>
          {week
            ? WEEKDAYS.map((name, index) => (
                <Fragment key={name}>
                  <LineRow id={`gun-${name}`} height={44} index={index}>
                    <Press onPress={() => selectDay(name)} accessibilityLabel={`${name} gününü aç`}>
                      <Text style={[type.smallBold, { color: name === today ? c.accent : c.text }]}>{name}</Text>
                    </Press>
                  </LineRow>
                  {lines[name].rows.length > 0 ? (
                    <>
                      {rows(name, 0.4, index)}
                      {end(name, 56, index, index < 6)}
                    </>
                  ) : (
                    <LineRow id={`bos-${name}`} height={52} index={index} line={index < 6}>
                      <LineItem size="small" faded title="Ders yok" />
                    </LineRow>
                  )}
                </Fragment>
              ))
            : (
                <>
                  {rows(day, 1, 0)}
                  {end(day, 40, dayLine.rows.length, false)}
                </>
              )}
        </LineBoard>
      )}
      <ClassSheet
        sheet={sheet}
        onSaved={(saved) => {
          if (!week && saved !== day) selectDay(saved);
        }}
      />
    </Page>
  );
}
