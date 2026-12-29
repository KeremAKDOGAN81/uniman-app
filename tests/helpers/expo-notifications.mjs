// Zamanlanan bildirimleri bellekte tutar; aynı kimlikle zamanlamak eskisinin yerine geçer (gerçekteki gibi).
export const scheduled = new Map();
/** Android'in kurulu alarmlarının kimlikleri. Paketin listesinden (`scheduled`) ayrıdır: Android alarmları silince liste değişmez. */
const alarms = new Set();
/** Android'in alarmları silmesi: tam saat izni kapatılınca ya da uygulama zorla durdurulunca olur. */
export const loseAlarms = () => alarms.clear();
/** Telefonun kaldıramadığı bildirimlerin kimlikleri. */
export const stuck = new Set();
let onSchedule = () => {};
/** Her kurulumdan hemen önce çağrılır; o anda telefonda ne olduğuna bakmak için. */
export function beforeSchedule(look) {
  onSchedule = look;
}
let broken = false;
/** Telefonun bildirim servisi cevap vermiyor. */
export function breakService(value) {
  broken = value;
}
export function resetNotifications() {
  scheduled.clear();
  shown.clear();
  channels.clear();
  deletedChannels.clear();
  alarms.clear();
  stuck.clear();
  beforeSchedule(() => {});
  breakService(false);
  hideChannels(false);
  refuse(undefined);
  setPermission('granted');
  setExactTime(false);
}
let nextId = 0;
let permission = 'granted';
/** Telefonun ayarlarındaki bildirim izni: 'granted' ya da 'denied'. */
export function setPermission(status) {
  permission = status;
  asked = 0;
}
let asked = 0;
/** İzin penceresi, izin son ayarlandığından beri kaç kez açıldı. */
export const timesAsked = () => asked;

/** Paketin kendi sayıları (NotificationChannelManager.types). */
export const AndroidImportance = { NONE: 2, HIGH: 6 };
export const SchedulableTriggerInputTypes = { DATE: 'date', DAILY: 'daily', WEEKLY: 'weekly' };
export function setNotificationHandler() {}
/** Telefonun bildirim ayarında görünen kanallar: kimlik → { id, name, importance }. */
export const channels = new Map();
const deletedChannels = new Map();
export async function setNotificationChannelAsync(id, { name, importance }) {
  if (broken) throw new Error('Bildirim servisi cevap vermiyor');
  // Android var olan kanalın yalnızca adını değiştirir; silineni yeniden kurunca kullanıcının ayarını geri getirir.
  const known = channels.get(id) ?? deletedChannels.get(id);
  channels.set(id, { id, name, importance: known?.importance ?? importance });
}
export async function deleteNotificationChannelAsync(id) {
  if (broken) throw new Error('Bildirim servisi cevap vermiyor');
  if (channels.has(id)) deletedChannels.set(id, channels.get(id));
  channels.delete(id);
}
let channelsUnreadable = false;
/** Telefon yalnızca kanal listesini vermiyor. */
export function hideChannels(value) {
  channelsUnreadable = value;
}
export async function getNotificationChannelsAsync() {
  if (broken || channelsUnreadable) throw new Error('Bildirim servisi cevap vermiyor');
  return [...channels.values()];
}
/** Kullanıcının kanalı telefonun bildirim ayarından kapatması ya da açması. */
export function setChannelOff(id, off) {
  channels.get(id).importance = off ? AndroidImportance.NONE : AndroidImportance.HIGH;
}
export async function getPermissionsAsync() {
  return { status: permission };
}
export async function requestPermissionsAsync() {
  asked++;
  return { status: permission };
}
let exact = false;
let exactAnswer = false;
/** Android'in tam saat izni; kullanıcı onu yalnızca telefonun kendi sayfasından değiştirir. */
export function setExactTime(granted) {
  exact = granted;
}
/** Kullanıcı açılan izin sayfasında anahtarı açacak mı? */
export function setExactAnswer(granted) {
  exactAnswer = granted;
}
export async function getExactAlarmPermissionsAsync() {
  return { granted: exact };
}
export async function requestExactAlarmPermissionsAsync() {
  exact ||= exactAnswer;
  return { granted: exact };
}

/** Hemen gösterilen bildirimler: kimlik → istek. Aynı kimlik eskisinin yerine geçer. */
export const shown = new Map();
let refused;
/** Metni uyan bildirimi telefon kabul etmez; boş bırakılırsa hepsini kabul eder. */
export function refuse(body) {
  refused = body;
}
export async function scheduleNotificationAsync(request) {
  onSchedule();
  const identifier = request.identifier ?? `bildirim-${++nextId}`;
  // Türü olmayan tetik (null ya da yalnız channelId) beklemeden gösterilir, kurulu listesine girmez.
  if (!request.trigger?.type) {
    if (refused?.test(request.content.body)) throw new Error('Bildirim kabul edilmedi');
    shown.set(identifier, request);
    return identifier;
  }
  // Paket önce listesine yazar, alarmı sonra kurar; alarm kurulamazsa kayıt listede kalır.
  scheduled.set(identifier, { ...request, identifier });
  if (refused?.test(request.content.body)) throw new Error('Bildirim kabul edilmedi');
  alarms.add(identifier);
  return identifier;
}
export async function getAllScheduledNotificationsAsync() {
  if (broken) throw new Error('Bildirim servisi cevap vermiyor');
  return [...scheduled.values()];
}
export async function cancelScheduledNotificationAsync(identifier) {
  if (stuck.has(identifier)) throw new Error('Bildirim kaldırılamadı');
  scheduled.delete(identifier);
  alarms.delete(identifier);
}
const pending = () => [...scheduled.values()].filter(({ identifier }) => alarms.has(identifier));

/** Başlığı uyan kurulu bildirimlerin metinleri. */
export const scheduledBodies = (title) =>
  pending().filter(({ content }) => title.test(content.title)).map(({ content }) => content.body);

/** Verilen anda (yerel saat) telefona düşecek bildirimlerin içerikleri. */
export function deliveredAt(when) {
  const at = new Date(when);
  return pending()
    .filter(({ trigger }) => {
      if (trigger.type === 'date') return new Date(trigger.date).getTime() === at.getTime();
      const sameClock = trigger.hour === at.getHours() && trigger.minute === at.getMinutes();
      if (trigger.type === 'daily') return sameClock;
      return sameClock && trigger.weekday === at.getDay() + 1;
    })
    .map(({ content }) => content);
}
