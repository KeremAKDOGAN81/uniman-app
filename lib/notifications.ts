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

/**
 * Bildirimler tam saatinde gelebiliyor mu. Android'de ayrı bir izindir ve yeni telefonlarda kapalı gelir;
 * kapalıyken bildirim bir saate kadar gecikebilir. iPhone'da hep `true`.
 */
export async function hasExactTime(): Promise<boolean> {
  return (await Notifications.getExactAlarmPermissionsAsync()).granted;
}

/** Telefonun izin sayfasını açar, kullanıcı uygulamaya dönünce sonucu verir. */
export async function requestExactTime(): Promise<boolean> {
  return (await Notifications.requestExactAlarmPermissionsAsync()).granted;
}

/** Bildirimin içinde durur; saati ya da metni değiştiyse eskisi bununla anlaşılır. */
const keyOf = ({ at, title, body }: PlannedNotification) => JSON.stringify([at.toISOString(), title, body]);

/**
 * Telefondaki bildirimleri plana eşitler: plandan çıkanı ve değişeni kaldırır, eksiği kurar.
 * Yarıda kalırsa bir sonraki çağrı tamamlar. `false`: telefon bildirime izin vermiyor.
 *
 * Tam saat izni (`exact`) değiştiyse hepsi yeniden kurulur: izin verilince eskiler kendiliğinden
 * tam saatli olmaz, geri alınınca da Android onları siler.
 */
export async function syncNotifications(
  plan: PlannedNotification[],
  { exact, mayAsk }: { exact: boolean; mayAsk: boolean }
): Promise<boolean> {
  const isPast = ({ at }: PlannedNotification) => at.getTime() <= Date.now();
  const missing = new Map(plan.map((item) => [item.id, item]));
  for (const { identifier, content } of await Notifications.getAllScheduledNotificationsAsync()) {
    const wanted = missing.get(identifier);
    // Zamanı geçmiş olan yeniden kurulamaz; geciktiyse olduğu gibi beklemeli.
    const isCurrent =
      wanted && content.data?.key === keyOf(wanted) && (content.data?.exact === exact || isPast(wanted));
    if (isCurrent) missing.delete(identifier);
    else await Notifications.cancelScheduledNotificationAsync(identifier);
  }

  const allowed = await (mayAsk && plan.length > 0 ? ensureNotificationPermission() : hasNotificationPermission());
  if (!allowed) return false;

  for (const item of missing.values()) {
    if (isPast(item)) continue;
    try {
      await Notifications.scheduleNotificationAsync({
        identifier: item.id,
        content: { title: item.title, body: item.body, sound: 'default', data: { key: keyOf(item), exact } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: item.at, channelId: CHANNEL_ID },
      });
    } catch (error) {
      console.warn('Bildirim kurulamadı', item.id, error);
    }
  }
  return true;
}
