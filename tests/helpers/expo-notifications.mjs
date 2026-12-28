// Zamanlanan bildirimleri bellekte tutar; aynı kimlikle zamanlamak eskisinin yerine geçer (gerçekteki gibi).
export const scheduled = new Map();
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

export const AndroidImportance = { HIGH: 4 };
export const SchedulableTriggerInputTypes = { DATE: 'date', DAILY: 'daily', WEEKLY: 'weekly' };
export function setNotificationHandler() {}
export async function setNotificationChannelAsync() {}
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

let refused;
/** Metni uyan bildirimi telefon kabul etmez; boş bırakılırsa hepsini kabul eder. */
export function refuse(body) {
  refused = body;
}
export async function scheduleNotificationAsync(request) {
  if (refused?.test(request.content.body)) throw new Error('Bildirim kabul edilmedi');
  const identifier = request.identifier ?? `bildirim-${++nextId}`;
  scheduled.set(identifier, { ...request, identifier });
  return identifier;
}
export async function getAllScheduledNotificationsAsync() {
  return [...scheduled.values()];
}
export async function cancelScheduledNotificationAsync(identifier) {
  scheduled.delete(identifier);
}

/** Başlığı uyan kurulu bildirimlerin metinleri. */
export const scheduledBodies = (title) =>
  [...scheduled.values()].filter(({ content }) => title.test(content.title)).map(({ content }) => content.body);

/** Verilen anda (yerel saat) telefona düşecek bildirimlerin içerikleri. */
export function deliveredAt(when) {
  const at = new Date(when);
  return [...scheduled.values()]
    .filter(({ trigger }) => {
      if (trigger.type === 'date') return new Date(trigger.date).getTime() === at.getTime();
      const sameClock = trigger.hour === at.getHours() && trigger.minute === at.getMinutes();
      if (trigger.type === 'daily') return sameClock;
      return sameClock && trigger.weekday === at.getDay() + 1;
    })
    .map(({ content }) => content);
}
