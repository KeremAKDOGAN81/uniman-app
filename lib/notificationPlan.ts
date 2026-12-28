import { minutesFromClock, toDateInput, todayWeekday } from '@/lib/dates';
import { upcomingMorningSummaries } from '@/lib/morningSummary';
import type { Reminder, ScheduleItem } from '@/lib/types';

/** iPhone bir uygulamanın en çok 64 bekleyen bildirimini tutar, fazlasını haber vermeden atar. */
const LIMIT = 60;
/** Sınav ve ödevler önce yer alır; ne kadar çok olurlarsa olsunlar derslere ve sabah özetine bu kadarı kalır. */
const ROOM_FOR_DAILY = 20;
/** Uygulama hiç açılmazsa ders hatırlatmaları ve sabah özeti en çok bu kadar gün daha gelir. */
const CLASS_DAYS = 28;
const SUMMARY_DAYS = 14;
/** Tam saat izni yokken Android bir bildirimi en çok bu kadar geciktirir. */
const MAX_DELAY = 60 * 60 * 1000;

export type PlannedNotification = {
  /** Aynı bildirimde hep aynı kalır; telefondaki eskisi bununla bulunur. */
  id: string;
  at: Date;
  title: string;
  body: string;
};

type Source = {
  /** Etkin dönemin programı. */
  schedule: ScheduleItem[];
  reminders: Reminder[];
  morningSummary: boolean;
};

/**
 * Telefonda kurulu olması gereken bütün bildirimler. Zamanı az önce geçenler de içindedir:
 * telefon onları geciktirmiş olabilir, gelmeden kaldırılmamalı.
 */
export function planNotifications({ schedule, reminders, morningSummary }: Source, now = new Date()): PlannedNotification[] {
  const since = new Date(now.getTime() - MAX_DELAY);
  const nearestFirst = (items: PlannedNotification[]) =>
    items.filter(({ at }) => at > since).sort((a, b) => a.at.getTime() - b.at.getTime());

  const tasks = nearestFirst(reminders.flatMap(taskNotifications));
  const daily = [
    ...classNotifications(schedule, since),
    ...(morningSummary ? summaryNotifications(schedule, reminders, since) : []),
  ];
  const reserved = tasks.slice(0, LIMIT - ROOM_FOR_DAILY);
  const rest = nearestFirst([...tasks.slice(reserved.length), ...daily]);
  return [...reserved, ...rest].slice(0, LIMIT);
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
  const onTime = { id: `uniman-is-${id}`, at: due, title: `${kindLabel} hatırlatması`, body };
  if (leadHours === 0) return [onTime];
  return [
    {
      id: `uniman-is-${id}-erken`,
      at: new Date(due.getTime() - leadHours * 60 * 60 * 1000),
      title: leadHours === 24 ? `${kindLabel} yarın` : `${kindLabel} 1 saat kala`,
      body,
    },
    onTime,
  ];
}

function classNotifications(schedule: ScheduleItem[], since: Date): PlannedNotification[] {
  const reminded = schedule.filter((item) => item.remindHours > 0);
  return Array.from({ length: CLASS_DAYS }, (_, offset) => {
    const day = new Date(since.getFullYear(), since.getMonth(), since.getDate() + offset);
    const weekday = todayWeekday(day);
    return reminded.flatMap(({ id, title, room, startTime, remindHours, ...item }) => {
      const start = minutesFromClock(startTime);
      if (item.weekday !== weekday || start === null) return [];
      return {
        id: `uniman-ders-${id}-${toDateInput(day)}`,
        // Gece yarısından önceye düşen saat bir önceki güne geçer.
        at: new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, start - remindHours * 60),
        title: `${remindHours} saat sonra ders`,
        body: `${title}${room ? ` · ${room}` : ''} saat ${startTime}`,
      };
    });
  }).flat();
}

function summaryNotifications(schedule: ScheduleItem[], reminders: Reminder[], since: Date): PlannedNotification[] {
  return upcomingMorningSummaries(schedule, reminders, SUMMARY_DAYS, since).map((summary) => ({
    id: `uniman-ozet-${toDateInput(summary.at)}`,
    ...summary,
  }));
}
