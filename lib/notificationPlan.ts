import { Platform } from 'react-native';

import { classDays, classesOn, type Calendar } from '@/lib/calendar';
import { formatDurationMinutes, minutesFromClock, toDateInput } from '@/lib/dates';
import { upcomingMorningSummaries } from '@/lib/morningSummary';
import type { Reminder, ScheduleItem } from '@/lib/types';

/**
 * iPhone bir uygulamanın en çok 64 bekleyen bildirimini tutar, fazlasını haber vermeden atar.
 * Android 500 alarma izin verir; 200, çok yoğun bir programı da dört hafta boyunca karşılar.
 */
const limit = () => (Platform.OS === 'ios' ? 60 : 200);
/** Sınav ve ödevler önce yer alır; ne kadar çok olurlarsa olsunlar derslere ve sabah özetine bu kadarı kalır. */
const ROOM_FOR_DAILY = 20;
/** Uygulama hiç açılmazsa ders hatırlatmaları en çok bu kadar gün daha gelir. Tatiller ve dönem dışı bu günlerden sayılmaz. */
const CLASS_DAYS = 28;
/** Uygulama hiç açılmazsa en çok bu kadar sabah özeti daha gelir. */
const SUMMARIES = 14;
const HOUR = 60 * 60 * 1000;

/** Telefonun bildirim ayarında ayrı ayrı kapatılabilen türler. */
export type ChannelId = 'uniman-is' | 'uniman-ders' | 'uniman-ozet';

export type PlannedNotification = {
  /** Aynı bildirimde hep aynı kalır; telefondaki eskisi bununla bulunur. */
  id: string;
  channel: ChannelId;
  at: Date;
  /** Gecikirse en geç bu ana kadar beklenir, sonrasında bir işe yaramaz. */
  until: Date;
  title: string;
  body: string;
};

type Source = {
  /** Etkin dönemin programı. */
  schedule: ScheduleItem[];
  /** Etkin dönemin tarihleri ve tatiller; dışında kalan günde ders yok sayılır. */
  calendar: Calendar;
  reminders: Reminder[];
  morningSummary: boolean;
};

/**
 * Telefonda kurulu olması gereken bütün bildirimler. Zamanı geçmiş ama hâlâ işe yarayanlar da içindedir:
 * Android, tam saat izni yokken ve güç tasarrufunda bildirimi geciktirebilir; gelmeden kaldırılmamalı.
 */
export function planNotifications(
  { schedule, calendar, reminders, morningSummary }: Source,
  now = new Date()
): PlannedNotification[] {
  const nearestFirst = (items: PlannedNotification[]) =>
    items.filter(({ until }) => until > now).sort((a, b) => a.at.getTime() - b.at.getTime());

  const tasks = nearestFirst(reminders.flatMap(taskNotifications));
  const daily = [
    ...classNotifications(schedule, calendar, now),
    ...(morningSummary ? summaryNotifications(schedule, calendar, reminders, now) : []),
  ];
  const reserved = tasks.slice(0, limit() - ROOM_FOR_DAILY);
  const rest = nearestFirst([...tasks.slice(reserved.length), ...daily]);
  return [...reserved, ...rest].slice(0, limit());
}

function taskNotifications({ id, title, kind, dueAt, leadHours, done }: Reminder): PlannedNotification[] {
  if (done) return [];
  const due = new Date(dueAt);
  const kindLabel = kind === 'sinav' ? 'Sınav' : 'Ödev';
  const body = `${title} — ${due.toLocaleString('tr-TR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })}`;
  const channel = 'uniman-is';
  const onTime: PlannedNotification = {
    id: `uniman-is-${id}`,
    channel,
    at: due,
    until: new Date(due.getTime() + HOUR),
    title: `${kindLabel} hatırlatması`,
    body,
  };
  if (leadHours === 0) return [onTime];
  return [
    {
      id: `uniman-is-${id}-erken`,
      channel,
      at: new Date(due.getTime() - leadHours * HOUR),
      until: due,
      title: leadHours === 24 ? `${kindLabel} yarın` : `${kindLabel} 1 saat kala`,
      body,
    },
    onTime,
  ];
}

function classNotifications(schedule: ScheduleItem[], calendar: Calendar, now: Date): PlannedNotification[] {
  const reminded = schedule.filter((item) => item.remindMinutes > 0);
  return classDays(now, calendar, CLASS_DAYS).flatMap((day) =>
    classesOn(day, reminded, calendar).flatMap(({ id, title, room, startTime, remindMinutes }) => {
      const start = minutesFromClock(startTime);
      if (start === null) return [];
      const at = (minutes: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, minutes);
      return {
        id: `uniman-ders-${id}-${toDateInput(day)}`,
        channel: 'uniman-ders',
        // Gece yarısından önceye düşen saat bir önceki güne geçer.
        at: at(start - remindMinutes),
        until: at(start),
        title: `${formatDurationMinutes(remindMinutes)} sonra ders`,
        body: `${title}${room ? ` · ${room}` : ''} saat ${startTime}`,
      };
    })
  );
}

function summaryNotifications(
  schedule: ScheduleItem[],
  calendar: Calendar,
  reminders: Reminder[],
  now: Date
): PlannedNotification[] {
  const since = new Date(now.getTime() - HOUR);
  return upcomingMorningSummaries(schedule, calendar, reminders, SUMMARIES, since).map((summary) => ({
    id: `uniman-ozet-${toDateInput(summary.at)}`,
    channel: 'uniman-ozet',
    until: new Date(summary.at.getTime() + HOUR),
    ...summary,
  }));
}
