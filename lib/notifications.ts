import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

import type { ChannelId, PlannedNotification } from '@/lib/notificationPlan';

/** Android'in bildirim ayarında görünen türler; kullanıcı her birini ayrı kapatabilir. */
const CHANNELS: Record<ChannelId, { name: string; description: string }> = {
  'uniman-is': { name: 'Sınav ve ödev', description: 'Sınav ve ödev hatırlatmaları' },
  'uniman-ders': { name: 'Dersler', description: 'Derse az kala gelen hatırlatmalar' },
  'uniman-ozet': { name: 'Sabah özeti', description: "Günün özeti, 07.30'da" },
};
export const channelName = (id: ChannelId): string => CHANNELS[id].name;

/** Eskiden her şey bu tek kanaldan geliyordu. */
const OLD_CHANNEL = 'uniman-reminders';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function configureNotifications(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    for (const [id, texts] of Object.entries(CHANNELS)) {
      await Notifications.setNotificationChannelAsync(id, {
        ...texts,
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
      });
    }
    await Notifications.deleteNotificationChannelAsync(OLD_CHANNEL);
  } catch (error) {
    console.warn('Bildirim kanalları kurulamadı', error);
  }
}

/** Kullanıcının telefonun bildirim ayarından kapattığı ve açık bıraktığı türler. iPhone'da kanal yok, hepsi açıktır. */
async function channelsByState(): Promise<{ muted: ChannelId[]; open: ChannelId[] }> {
  const ids = Object.keys(CHANNELS) as ChannelId[];
  if (Platform.OS !== 'android') return { muted: [], open: ids };
  const off = (await Notifications.getNotificationChannelsAsync())
    .filter(({ importance }) => importance === Notifications.AndroidImportance.NONE)
    .map(({ id }) => id);
  return { muted: ids.filter((id) => off.includes(id)), open: ids.filter((id) => !off.includes(id)) };
}

/** Telefonun ayarından kapatılmış türler. Yalnızca bilgi içindir; okunamazsa boştur, bildirimlerin kurulmasını durdurmaz. */
export async function mutedChannels(): Promise<ChannelId[]> {
  try {
    return (await channelsByState()).muted;
  } catch (error) {
    console.warn('Bildirim kanalları okunamadı', error);
    return [];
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

/** Beklemeden gelen bir bildirim gösterir. `off`: telefonda bildirimler ya da türlerin hepsi kapalı. Telefon kabul etmezse hata verir. */
export async function showTestNotification(): Promise<'ok' | 'off'> {
  if (!(await ensureNotificationPermission())) return 'off';
  const [channelId] = (await channelsByState()).open;
  if (!channelId) return 'off';
  await Notifications.scheduleNotificationAsync({
    identifier: 'uniman-deneme',
    content: { title: 'Deneme bildirimi', body: 'Hatırlatmalar da böyle gelecek.', sound: 'default' },
    trigger: { channelId },
  });
  return 'ok';
}

const isPast = ({ at }: PlannedNotification) => at.getTime() <= Date.now();

/** `false`: telefon kabul etmedi. */
async function schedule(item: PlannedNotification, exact: boolean): Promise<boolean> {
  try {
    await Notifications.scheduleNotificationAsync({
      identifier: item.id,
      content: {
        title: item.title,
        body: item.body,
        sound: 'default',
        data: { at: item.at.toISOString(), exact, channel: item.channel },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: item.at, channelId: item.channel },
    });
    return true;
  } catch (error) {
    console.warn('Bildirim kurulamadı', item.id, error);
    // Android'de kayıt alarmsız kalmış olabilir; kalırsa bir sonraki eşitleme onu kurulu sanır.
    await cancel(item.id);
    return false;
  }
}

async function cancel(id: string): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch (error) {
    console.warn('Bildirim kaldırılamadı', id, error);
  }
}

/**
 * Telefondaki bildirimleri plana eşitler: plandan çıkanı kaldırır, değişeni ve eksiği kurar.
 * Yarıda kalırsa bir sonraki çağrı tamamlar. İstekler birlikte gönderilir; sırayla beklemek yoğun programda saniyeler sürüyor.
 *
 * Tam saat izni (`exact`) değiştiyse hepsi yeniden kurulur: izin verilince eskiler kendiliğinden
 * tam saatli olmaz. Kanalı değişen de yeniden kurulur; silinmiş kanala bağlı kalan, telefonun ayarında
 * "Miscellaneous" adıyla görünen başka bir kanaldan gelir. `renew` ise değişmeyenler de yeniden kurulur: Android alarmları sildiğinde
 * (izin geri alınınca, Android 14 ve öncesinde uygulama zorla durdurulunca) paketin listesi bunu göstermez.
 */
export async function syncNotifications(
  plan: PlannedNotification[],
  { exact, mayAsk, renew }: { exact: boolean; mayAsk: boolean; renew: boolean }
): Promise<SyncResult> {
  const allowed = await (mayAsk && plan.length > 0 ? ensureNotificationPermission() : hasNotificationPermission());
  const stale: string[] = [];
  const missing = new Map(plan.map((item) => [item.id, item]));
  for (const { identifier, content } of await Notifications.getAllScheduledNotificationsAsync()) {
    const wanted = missing.get(identifier);
    // Zamanı geçmiş olan yeniden kurulamaz; geciktiyse olduğu gibi beklemeli.
    const isCurrent =
      wanted &&
      content.data?.at === wanted.at.toISOString() &&
      (isPast(wanted) || (content.title === wanted.title && content.body === wanted.body));
    if (isCurrent) {
      const isSame = content.data?.exact === exact && content.data?.channel === wanted.channel;
      if (!renew && isSame) missing.delete(identifier);
    } else if (!wanted || !allowed || isPast(wanted)) {
      stale.push(identifier);
    }
    // Kalanlar aşağıda aynı kimlikle kurulur ve eskisinin yerine geçer; arada bildirimsiz an olmaz.
  }
  await Promise.all(stale.map(cancel));
  if (!allowed) return 'off';

  const upcoming = [...missing.values()].filter((item) => !isPast(item));
  const accepted = await Promise.all(upcoming.map((item) => schedule(item, exact)));
  return accepted.every(Boolean) ? 'ok' : 'failed';
}
