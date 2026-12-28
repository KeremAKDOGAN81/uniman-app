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
 * kapalıyken bildirim bir saate kadar, güç tasarrufunda daha da çok gecikebilir. iPhone'da hep `true`.
 */
export async function hasExactTime(): Promise<boolean> {
  return (await Notifications.getExactAlarmPermissionsAsync()).granted;
}

/** Telefonun izin sayfasını açar, kullanıcı uygulamaya dönünce sonucu verir. */
export async function requestExactTime(): Promise<boolean> {
  return (await Notifications.requestExactAlarmPermissionsAsync()).granted;
}

/** `off`: telefon bildirime izin vermiyor. `failed`: en az biri kurulamadı, bir sonraki eşitleme yeniden dener. */
export type SyncResult = 'ok' | 'off' | 'failed';

async function cancel(id: string): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch (error) {
    console.warn('Bildirim kaldırılamadı', id, error);
  }
}

/**
 * Telefondaki bildirimleri plana eşitler: plandan çıkanı kaldırır, değişeni ve eksiği kurar.
 * Yarıda kalırsa bir sonraki çağrı tamamlar.
 *
 * Tam saat izni (`exact`) değiştiyse hepsi yeniden kurulur: izin verilince eskiler kendiliğinden
 * tam saatli olmaz. `renew` ise değişmeyenler de yeniden kurulur: Android alarmları sildiğinde
 * (izin geri alınınca, uygulama zorla durdurulunca) paketin listesi bunu göstermez.
 */
export async function syncNotifications(
  plan: PlannedNotification[],
  { exact, mayAsk, renew }: { exact: boolean; mayAsk: boolean; renew: boolean }
): Promise<SyncResult> {
  const allowed = await (mayAsk && plan.length > 0 ? ensureNotificationPermission() : hasNotificationPermission());
  const isPast = ({ at }: PlannedNotification) => at.getTime() <= Date.now();
  const missing = new Map(plan.map((item) => [item.id, item]));
  for (const { identifier, content } of await Notifications.getAllScheduledNotificationsAsync()) {
    const wanted = missing.get(identifier);
    // Zamanı geçmiş olan yeniden kurulamaz; geciktiyse olduğu gibi beklemeli.
    const isCurrent =
      wanted &&
      content.data?.at === wanted.at.toISOString() &&
      (isPast(wanted) || (content.title === wanted.title && content.body === wanted.body));
    if (isCurrent) {
      if (!renew && content.data?.exact === exact) missing.delete(identifier);
    } else if (!wanted || !allowed || isPast(wanted)) {
      await cancel(identifier);
    }
    // Kalanlar aşağıda aynı kimlikle kurulur ve eskisinin yerine geçer; arada bildirimsiz an olmaz.
  }
  if (!allowed) return 'off';

  let result: SyncResult = 'ok';
  for (const item of missing.values()) {
    if (isPast(item)) continue;
    try {
      await Notifications.scheduleNotificationAsync({
        identifier: item.id,
        content: { title: item.title, body: item.body, sound: 'default', data: { at: item.at.toISOString(), exact } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: item.at, channelId: CHANNEL_ID },
      });
    } catch (error) {
      console.warn('Bildirim kurulamadı', item.id, error);
      result = 'failed';
      // Android'de kayıt alarmsız kalmış olabilir; kalırsa bir sonraki eşitleme onu kurulu sanır.
      await cancel(item.id);
    }
  }
  return result;
}
