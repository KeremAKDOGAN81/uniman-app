import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

import type { PlannedNotification } from '@/lib/notificationPlan';

const CHANNEL_ID = 'uniman-reminders';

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

async function hasNotificationPermission(): Promise<boolean> {
  return (await Notifications.getPermissionsAsync()).status === 'granted';
}

/** İzin yoksa telefonun izin penceresini açar; yalnızca kullanıcının yaptığı bir işten sonra çağrılır. */
export async function ensureNotificationPermission(): Promise<boolean> {
  await configureNotifications();
  if (await hasNotificationPermission()) return true;
  return (await Notifications.requestPermissionsAsync()).status === 'granted';
}

/** Bildirimin içinde durur; saati ya da metni değiştiyse eskisi bununla anlaşılır. */
const keyOf = ({ at, title, body }: PlannedNotification) => JSON.stringify([at.toISOString(), title, body]);

/**
 * Telefondaki bildirimleri plana eşitler: plandan çıkanı ve değişeni kaldırır, eksiği kurar.
 * Yarıda kalırsa bir sonraki çağrı tamamlar. `false`: telefon bildirime izin vermiyor.
 */
export async function syncNotifications(plan: PlannedNotification[], mayAsk: boolean): Promise<boolean> {
  const missing = new Map(plan.map((item) => [item.id, item]));
  for (const { identifier, content } of await Notifications.getAllScheduledNotificationsAsync()) {
    const wanted = missing.get(identifier);
    if (wanted && content.data?.key === keyOf(wanted)) missing.delete(identifier);
    else await Notifications.cancelScheduledNotificationAsync(identifier);
  }

  const allowed = await (mayAsk && plan.length > 0 ? ensureNotificationPermission() : hasNotificationPermission());
  if (!allowed) return false;

  for (const item of missing.values()) {
    if (item.at.getTime() <= Date.now()) continue;
    try {
      await Notifications.scheduleNotificationAsync({
        identifier: item.id,
        content: { title: item.title, body: item.body, sound: 'default', data: { key: keyOf(item) } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: item.at, channelId: CHANNEL_ID },
      });
    } catch (error) {
      console.warn('Bildirim kurulamadı', item.id, error);
    }
  }
  return true;
}
