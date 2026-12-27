import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

import type { RemindHours, ReminderKind, Weekday } from '@/lib/types';

const CHANNEL_ID = 'uniman-reminders';
/** v1.2.0'daki, her gün aynı metni tekrarlayan bildirim. */
const LEGACY_MORNING_SUMMARY_ID = 'uniman-morning-summary';
/** Uygulama hiç açılmazsa sabah özeti bu kadar gün daha gelir; her açılışta yenilenir. */
export const MORNING_SUMMARY_DAYS = 14;

function morningSummaryId(day: number): string {
  return `uniman-morning-summary-${day}`;
}

const EXPO_WEEKDAY: Record<Weekday, number> = {
  Pazartesi: 2,
  Salı: 3,
  Çarşamba: 4,
  Perşembe: 5,
  Cuma: 6,
  Cumartesi: 7,
  Pazar: 1,
};

export function classRemindClock(
  weekday: Weekday,
  startTime: string,
  hoursBefore: Exclude<RemindHours, 0>
): { weekday: number; hour: number; minute: number } | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(startTime.trim());
  if (!match) return null;
  let expoWeekday = EXPO_WEEKDAY[weekday];
  let total = Number(match[1]) * 60 + Number(match[2]) - hoursBefore * 60;
  while (total < 0) {
    total += 24 * 60;
    expoWeekday -= 1;
    if (expoWeekday < 1) expoWeekday = 7;
  }
  return {
    weekday: expoWeekday,
    hour: Math.floor(total / 60),
    minute: total % 60,
  };
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function configureNotifications(): Promise<void> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'UniMan hatırlatmaları',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
    });
  }
}

export async function hasNotificationPermission(): Promise<boolean> {
  return (await Notifications.getPermissionsAsync()).status === 'granted';
}

/** İzin yoksa telefonun izin penceresini açar; yalnızca kullanıcının yaptığı bir işten sonra çağrılır. */
export async function ensureNotificationPermission(): Promise<boolean> {
  await configureNotifications();
  if (await hasNotificationPermission()) return true;
  return (await Notifications.requestPermissionsAsync()).status === 'granted';
}

function packNotificationIds(ids: string[]): string | null {
  const clean = ids.filter(Boolean);
  if (clean.length === 0) return null;
  return clean.join(',');
}

export function unpackNotificationIds(value: string | null | undefined): string[] {
  if (!value) return [];
  return value.split(',').map((part) => part.trim()).filter(Boolean);
}

type ReminderNotification = {
  title: string;
  kind: ReminderKind;
  dueAt: Date;
  /** 0 = sadece saatinde; 1 = 1 saat önce + saatinde; 24 = 1 gün önce + saatinde */
  leadHours: 0 | 1 | 24;
};

type ClassNotification = {
  title: string;
  weekday: Weekday;
  startTime: string;
  hoursBefore: 1 | 2 | 3;
  room: string;
};

/** Bildirimin içinde durur; kayıt değiştiği halde bildirimi eski kaldıysa anlaşılsın diye. */
export function reminderKey({ title, kind, dueAt, leadHours }: ReminderNotification): string {
  return JSON.stringify([title, kind, dueAt.toISOString(), leadHours]);
}

export function classKey({ title, weekday, startTime, hoursBefore, room }: ClassNotification): string {
  return JSON.stringify([title, weekday, startTime, hoursBefore, room]);
}

/** Telefonda kurulu ders, sınav ve ödev bildirimleri: numarası ve kurulurken yazılan anahtarı. */
export async function scheduledKeys(): Promise<Map<string, unknown>> {
  const requests = await Notifications.getAllScheduledNotificationsAsync();
  return new Map(
    requests
      .filter(({ identifier }) => !identifier.startsWith(LEGACY_MORNING_SUMMARY_ID))
      .map(({ identifier, content }) => [identifier, content.data?.key])
  );
}

export async function scheduleReminderNotification(input: ReminderNotification): Promise<string | null> {
  const allowed = await ensureNotificationPermission();
  if (!allowed) return null;

  const kindLabel = input.kind === 'sinav' ? 'Sınav' : 'Ödev';
  const timeLabel = input.dueAt.toLocaleString('tr-TR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
  const ids: string[] = [];
  const now = Date.now();
  const lead = input.leadHours;
  const data = { key: reminderKey(input) };

  if (lead > 0) {
    const earlyAt = new Date(input.dueAt.getTime() - lead * 60 * 60 * 1000);
    if (earlyAt.getTime() > now) {
      const earlyId = await Notifications.scheduleNotificationAsync({
        content: {
          title: lead === 24 ? `${kindLabel} yarın` : `${kindLabel} 1 saat kala`,
          body: `${input.title} — ${timeLabel}`,
          sound: 'default',
          data,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: earlyAt,
          channelId: CHANNEL_ID,
        },
      });
      ids.push(earlyId);
    }
  }

  if (input.dueAt.getTime() > now) {
    const dueId = await Notifications.scheduleNotificationAsync({
      content: {
        title: `${kindLabel} hatırlatması`,
        body: `${input.title} — ${timeLabel}`,
        sound: 'default',
        data,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: input.dueAt,
        channelId: CHANNEL_ID,
      },
    });
    ids.push(dueId);
  }

  return packNotificationIds(ids);
}

export async function scheduleClassReminderNotification(input: ClassNotification): Promise<string | null> {
  const allowed = await ensureNotificationPermission();
  if (!allowed) return null;
  const clock = classRemindClock(input.weekday, input.startTime, input.hoursBefore);
  if (!clock) return null;

  return Notifications.scheduleNotificationAsync({
    content: {
      title: `${input.hoursBefore} saat sonra ders`,
      body: `${input.title}${input.room ? ` · ${input.room}` : ''} saat ${input.startTime}`,
      sound: 'default',
      data: { key: classKey(input) },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
      weekday: clock.weekday,
      hour: clock.hour,
      minute: clock.minute,
      channelId: CHANNEL_ID,
    },
  });
}

export async function cancelReminderNotification(id: string | null): Promise<void> {
  if (!id) return;
  for (const part of unpackNotificationIds(id)) {
    try {
      await Notifications.cancelScheduledNotificationAsync(part);
    } catch {
      // Already fired or missing — ignore.
    }
  }
}

export async function cancelMorningSummaries(): Promise<void> {
  await cancelReminderNotification(LEGACY_MORNING_SUMMARY_ID);
  for (let day = 0; day < MORNING_SUMMARY_DAYS; day++) {
    await cancelReminderNotification(morningSummaryId(day));
  }
}

/** İzin yoksa hiçbir şey kurmaz ve `false` döner. */
export async function scheduleMorningSummaries(
  summaries: { at: Date; title: string; body: string }[],
  mayAsk: boolean
): Promise<boolean> {
  const allowed = await (mayAsk ? ensureNotificationPermission() : hasNotificationPermission());
  if (!allowed) return false;

  await cancelReminderNotification(LEGACY_MORNING_SUMMARY_ID);
  for (const [day, summary] of summaries.entries()) {
    // Aynı kimlikle zamanlamak eskisinin yerine geçer.
    await Notifications.scheduleNotificationAsync({
      identifier: morningSummaryId(day),
      content: { title: summary.title, body: summary.body, sound: 'default' },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: summary.at,
        channelId: CHANNEL_ID,
      },
    });
  }
  return true;
}
