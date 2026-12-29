import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { DayRows, LineItem } from '@/components/line/DayRows';
import { LineBoard, LineRow, type LineMarker } from '@/components/line/LineBoard';
import { Page, PageHeader } from '@/components/Page';
import { Actions, PrimaryButton, RoundButton, SoftButton, TextButton, useColors } from '@/components/ui';
import { type } from '@/constants/typography';
import { useClock } from '@/hooks/useClock';
import { useCalendar, useSchedule } from '@/hooks/useTermData';
import { absenceStatus } from '@/lib/attendance';
import { classesOn, dayNote } from '@/lib/calendar';
import { isUpcoming, minutesFromClock, minutesOfDay, toDateInput } from '@/lib/dates';
import { buildDayLine, dayLabel, dueLabel, nextClassDay, shortDuration } from '@/lib/dayLine';
import { hapticSuccess } from '@/lib/haptics';
import { recordAbsence } from '@/lib/recordAbsence';
import { courseLabel } from '@/lib/termScope';
import type { Reminder } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

const SCALE = 0.92;
const SHOWN_REMINDERS = 4;

function greeting(hour: number): string {
  if (hour >= 5 && hour < 12) return 'Günaydın';
  if (hour >= 12 && hour < 18) return 'İyi günler';
  return 'İyi akşamlar';
}

export default function HomeScreen() {
  const c = useColors();
  const router = useRouter();
  const now = useClock(15000);
  const schedule = useSchedule();
  const calendar = useCalendar();
  const courses = useAppStore((state) => state.courses);
  const terms = useAppStore((state) => state.terms);
  const activeTermId = useAppStore((state) => state.activeTermId);
  const reminders = useAppStore((state) => state.reminders);
  const absences = useAppStore((state) => state.absences);
  const profile = useAppStore((state) => state.profile);
  const toggleReminder = useAppStore((state) => state.toggleReminder);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const toggle = (key: string) => setOpenKey((last) => (last === key ? null : key));
  const openReminders = () =>
    router.navigate({ pathname: '/(tabs)/track', params: { bolum: 'hatirlatma', istek: String(Date.now()) } });

  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const line = useMemo(() => buildDayLine(classesOn(now, schedule, calendar), now), [schedule, calendar, now]);
  const nextDay = useMemo(() => nextClassDay(schedule, now, calendar), [schedule, calendar, now]);
  const note = dayNote(now, calendar);
  const upcoming = useMemo(
    () =>
      reminders
        .filter((item) => !item.done && isUpcoming(item.dueAt, now))
        .sort((a, b) => a.dueAt.localeCompare(b.dueAt)),
    [reminders, now]
  );

  const first = line.rows[0];
  const firstStart = first?.kind === 'class' ? minutesFromClock(first.item.startTime) : null;
  let marker: LineMarker;
  if (line.marker === null) marker = { from: 'simdi', label: time };
  else if (line.marker === 'before') marker = { from: 'once', label: time };
  else if (line.marker === 'after') marker = { from: 'son', label: time };
  else {
    const at = line.rows.findIndex((row) => typeof line.marker === 'object' && row.key === line.marker?.row);
    marker = { from: line.rows[at].key, to: line.rows[at + 1]?.key ?? 'son', ratio: line.marker.ratio, label: time };
  }

  const today = toDateInput(now);

  const shown = upcoming.slice(0, SHOWN_REMINDERS);
  const continues = shown.length > 0 || nextDay !== null;
  const beforeNextDay = nextDay ? shown.filter((item) => new Date(item.dueAt) < nextDay.date) : [];
  const afterNextDay = shown.filter((item) => !beforeNextDay.includes(item));
  /** Çizgi son satırda biter; altında bir şey yokken boşa uzamaz. */
  const lastReminder = afterNextDay[afterNextDay.length - 1];

  const reminderRow = (item: Reminder, index: number) => {
    const due = dueLabel(item.dueAt, now);
    const key = `hatirlatma-${item.id}`;
    return (
      <LineRow key={key} id={key} left={due.day} node="open" height={60} index={index} line={item !== lastReminder}>
        <LineItem
          size="small"
          title={item.title}
          detail={[
            `${item.kind === 'sinav' ? 'Sınav' : 'Ödev'}, ${due.detail}`,
            courseLabel(item.courseId, courses, terms, activeTermId),
          ]
            .filter(Boolean)
            .join('\n')}
          open={openKey === key}
          onPress={() => toggle(key)}>
          <Actions>
            <SoftButton
              label="Tamamlandı"
              onPress={() => {
                hapticSuccess();
                void toggleReminder(item.id);
              }}
            />
            <SoftButton label="Takipte aç" onPress={openReminders} />
          </Actions>
        </LineItem>
      </LineRow>
    );
  };

  const nextDayRow = nextDay ? (
    <LineRow
      key="sonraki-gun"
      id="sonraki-gun"
      left={dayLabel(nextDay.date, now)}
      node="open"
      height={60}
      index={line.rows.length + 1}
      line={lastReminder !== undefined}>
      <LineItem
        size="small"
        title={nextDay.label === 'Yarın' ? `${nextDay.items.length} ders` : `${nextDay.label}, ${nextDay.items.length} ders`}
        detail={`İlk ders ${nextDay.items[0].startTime}, ${nextDay.items[0].title}`}
        onPress={() =>
          router.navigate({
            pathname: '/(tabs)/schedule',
            params: { gun: nextDay.items[0].weekday, istek: String(Date.now()) },
          })
        }
      />
    </LineRow>
  ) : null;


  return (
    <Page
      header={
        <PageHeader
          title={now.toLocaleDateString('tr-TR', { weekday: 'long' })}
          soft={now.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })}
          note={[greeting(now.getHours()), profile?.firstName.trim()].filter(Boolean).join(', ')}
          actions={
            <RoundButton icon="settings-outline" label="Ayarlar" onPress={() => router.push('/settings')} />
          }
        />
      }>
      <LineBoard marker={marker} fill={line.rows.length > 0 ? { from: line.marker === 'before' ? 'once' : first.key } : undefined}>
        {line.rows.length === 0 ? (
          <LineRow id="simdi" left={time} height={schedule.length === 0 ? 0 : 96} line={continues}>
            {schedule.length === 0 ? (
              <View style={{ gap: 8, marginTop: -6.5, paddingBottom: 34, alignItems: 'flex-start' }}>
                <Text style={[type.lead, { color: c.text }]}>Programın boş</Text>
                <Text style={[type.body, { color: c.muted }]}>Derslerini ekle, bugünün bu çizgide görünsün.</Text>
                <View style={{ marginTop: 8 }}>
                  <PrimaryButton
                    label="Ders ekle"
                    onPress={() =>
                      router.navigate({ pathname: '/(tabs)/schedule', params: { ekle: String(Date.now()) } })
                    }
                  />
                </View>
              </View>
            ) : (
              <LineItem
                size="lead"
                title={note === null ? 'Bugün ders yok' : note.kind === 'holiday' ? 'Bugün tatil' : note.title}
                detail={note?.detail}
                open={note?.kind === 'after'}>
                <Actions>
                  <SoftButton label="Yeni dönem başlat" onPress={() => router.push('/terms')} />
                </Actions>
              </LineItem>
            )}
          </LineRow>
        ) : null}

        {line.marker === 'before' && firstStart !== null ? (
          <LineRow id="once" left={time} height={64}>
            <LineItem size="small" title={`İlk ders ${shortDuration(firstStart - minutesOfDay(now))} sonra`} />
          </LineRow>
        ) : null}

        <DayRows line={line} scale={SCALE} openKey={openKey} onToggle={toggle} live>
          {(item) => {
            const missed = absences.filter((absence) => absence.courseId === item.courseId);
            const written = missed.some((absence) => absence.missedOn === today);
            const limit = courses.find((course) => course.id === item.courseId)?.absenceLimit ?? null;
            const status = limit === null ? 'Yazıldı' : `Yazıldı. ${absenceStatus(limit, missed.length)}`;
            return (
              <Actions>
                <SoftButton
                  label="Not yaz"
                  onPress={() =>
                    router.navigate({
                      pathname: '/(tabs)/notes',
                      params: { ders: item.courseId, istek: String(Date.now()) },
                    })
                  }
                />
                <SoftButton
                  label={written ? status : 'Devamsızlık ekle'}
                  disabled={written}
                  onPress={() => void recordAbsence(item.courseId, today)}
                />
                <SoftButton
                  label="Dersi aç"
                  onPress={() => router.push({ pathname: '/course', params: { id: item.courseId } })}
                />
              </Actions>
            );
          }}
        </DayRows>

        {line.rows.length > 0 ? (
          <LineRow id="son" left={line.endTime ?? undefined} height={line.marker === 'after' ? 84 : 60} index={line.rows.length}
            line={continues}>
            {line.marker === 'after' ? (
              <LineItem title="Bugünkü dersler bitti" detail={`Son dersin bitişi ${line.endTime}`} />
            ) : null}
          </LineRow>
        ) : null}

        {beforeNextDay.map((item, index) => reminderRow(item, line.rows.length + 1 + index))}
        {nextDayRow}
        {afterNextDay.map((item, index) => reminderRow(item, line.rows.length + 2 + index))}
      </LineBoard>
      {upcoming.length > SHOWN_REMINDERS ? (
        <View style={{ paddingLeft: 100, alignItems: 'flex-start' }}>
          <TextButton
            label={`${upcoming.length - SHOWN_REMINDERS} hatırlatma daha`}
            onPress={openReminders}
          />
        </View>
      ) : null}
    </Page>
  );
}
