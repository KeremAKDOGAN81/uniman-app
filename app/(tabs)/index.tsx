import { useMemo, useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { DayRows, LineItem } from '@/components/line/DayRows';
import { LineBoard, LineRow, type LineMarker } from '@/components/line/LineBoard';
import { Page, PageHeader } from '@/components/Page';
import { Actions, PrimaryButton, RoundButton, SoftButton, TextButton, useColors } from '@/components/ui';
import { type } from '@/constants/typography';
import { useClock } from '@/hooks/useClock';
import { useActiveTerm, useCalendar, useSchedule } from '@/hooks/useTermData';
import { absenceStatus } from '@/lib/attendance';
import { classesOn, dayNote } from '@/lib/calendar';
import { isUpcoming, minutesFromClock, minutesOfDay, toDateInput } from '@/lib/dates';
import {
  buildDayLine,
  countdownTo,
  dayLabel,
  dueLabel,
  examAhead,
  examsOver,
  nextClassDay,
  shortDuration,
  shownReminders,
} from '@/lib/dayLine';
import { hapticSuccess } from '@/lib/haptics';
import { recordAbsence } from '@/lib/recordAbsence';
import { nextTermName } from '@/lib/terms';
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

/** Günün çizgisinde yapılacak tek iş varken: büyük yazı ve dolu düğme. */
function LeadAction({ title, detail, children }: { title: string; detail: string; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={{ gap: 8, marginTop: -6.5, paddingBottom: 34, alignItems: 'flex-start' }}>
      <Text style={[type.lead, { color: c.text }]}>{title}</Text>
      <Text style={[type.body, { color: c.muted }]}>{detail}</Text>
      <View style={{ marginTop: 8 }}>{children}</View>
    </View>
  );
}

export default function HomeScreen() {
  const c = useColors();
  const router = useRouter();
  const now = useClock(15000);
  const schedule = useSchedule();
  const calendar = useCalendar();
  const term = useActiveTerm();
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

  /** Ders olmayan günde ders gibi büyük yazılan sınav. Bugünse saatinde, değilse şu anın yanında durur. */
  const exam = line.rows.length === 0 && schedule.length > 0 ? examAhead(reminders, nextDay?.date ?? null, now) : null;
  const countdown = exam ? countdownTo(exam.dueAt, now) : null;
  const untilExam = exam && countdown?.today ? minutesOfDay(new Date(exam.dueAt)) - minutesOfDay(now) : null;
  const over = note?.kind === 'after' && examsOver(reminders, calendar.endsOn, now);

  const listed = exam && untilExam === null ? upcoming.filter((item) => item !== exam) : upcoming;
  const shown = shownReminders(listed, exam, SHOWN_REMINDERS);
  const continues = shown.length > 0 || nextDay !== null;
  const beforeNextDay = nextDay ? shown.filter((item) => new Date(item.dueAt) < nextDay.date) : [];
  const afterNextDay = shown.filter((item) => !beforeNextDay.includes(item));
  /** Çizgi son satırda biter; altında bir şey yokken boşa uzamaz. */
  const lastReminder = afterNextDay[afterNextDay.length - 1];

  const reminderItem = (item: Reminder, size: 'lead' | 'small', detail: ReactNode) => {
    const key = `hatirlatma-${item.id}`;
    const course = courseLabel(item.courseId, courses, terms, activeTermId);
    return (
      <LineItem
        size={size}
        title={item.title}
        detail={
          <>
            {detail}
            {course ? `\n${course}` : null}
          </>
        }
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
    );
  };

  const examItem = (item: Reminder, { today: isToday, left, when }: ReturnType<typeof countdownTo>) =>
    reminderItem(
      item,
      'lead',
      <>
        <Text style={[type.smallBold, { color: c.accent }]}>{left}</Text>
        {isToday ? null : `   ${when}`}
      </>
    );

  const reminderRow = (item: Reminder, index: number) => {
    const key = `hatirlatma-${item.id}`;
    const kind = item.kind === 'sinav' ? 'Sınav' : 'Ödev';
    const due = dueLabel(item.dueAt, now);
    const left = countdownTo(item.dueAt, now);
    // Sınav günü bugünün işleri, dersler gibi saatinde durur.
    const onTime = untilExam !== null && left.today;
    const big = item === exam;
    return (
      <LineRow
        key={key}
        id={key}
        left={onTime ? left.when : due.day}
        node="open"
        height={big ? 96 : 60}
        index={index}
        line={item !== lastReminder}>
        {big ? examItem(item, left) : reminderItem(item, 'small', `${kind}, ${onTime ? left.left.toLocaleLowerCase('tr-TR') : due.detail}`)}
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
          <LineRow id="simdi" left={time} height={untilExam === null ? 96 : 64} line={continues}>
            {schedule.length === 0 ? (
              <LeadAction title="Programın boş" detail="Derslerini ekle, bugünün bu çizgide görünsün.">
                <PrimaryButton
                  label="Ders ekle"
                  onPress={() =>
                    router.navigate({ pathname: '/(tabs)/schedule', params: { ekle: String(Date.now()) } })
                  }
                />
              </LeadAction>
            ) : untilExam !== null ? (
              <LineItem
                size="small"
                title={untilExam > 0 ? `Sınava ${shortDuration(untilExam)}` : 'Sınav başlıyor'}
              />
            ) : exam && countdown ? (
              examItem(exam, countdown)
            ) : over ? (
              <LeadAction
                title="Sınavlar bitti"
                detail={`Sıradaki dönem ${nextTermName(term?.name ?? '', now)}.`}>
                <PrimaryButton label="Yeni dönem başlat" onPress={() => router.push('/terms')} />
              </LeadAction>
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
      {listed.length > SHOWN_REMINDERS ? (
        <View style={{ paddingLeft: 100, alignItems: 'flex-start' }}>
          <TextButton
            label={`${listed.length - SHOWN_REMINDERS} hatırlatma daha`}
            onPress={openReminders}
          />
        </View>
      ) : null}
    </Page>
  );
}
