import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { Platform } from 'react-native';

import { useAsk } from '@/lib/ask';
import { configureNotifications } from '@/lib/notifications';
import { followUpReminder } from '@/lib/reminderFollowUp';
import { addClass, app, newPhone, restart, setNow } from './helpers/app.mjs';
import {
  channels,
  hideChannels,
  scheduled,
  scheduleNotificationAsync,
  setChannelOff,
  setNotificationChannelAsync,
} from './helpers/expo-notifications.mjs';

/** Başlığı uyan kurulu bildirimlerin kanalları. */
const kanallar = (title) => [
  ...new Set([...scheduled.values()].filter(({ content }) => title.test(content.title)).map(({ trigger }) => trigger.channelId)),
];

async function kayitlar() {
  await addClass('Pazartesi', 'Fizik', '09:00', '10:00', { remindMinutes: 15 });
  await app().addReminder({ courseId: null, title: 'Vize', kind: 'sinav', dueAt: new Date('2027-02-03T10:00:00'), leadHours: 24 });
  await app().addReminder({ courseId: null, title: 'Rapor', kind: 'odev', dueAt: new Date('2027-02-04T10:00:00'), leadHours: 0 });
}

// 20 Ocak 2027 Çarşamba
beforeEach(async () => {
  Platform.OS = 'android';
  setNow('2027-01-20T10:00:00');
  await newPhone();
  await configureNotifications();
});

test('telefonun ayarında üç kanal görünür', () => {
  assert.deepEqual([...channels.values()].map(({ name }) => name), ['Sınav ve ödev', 'Dersler', 'Sabah özeti']);
});

test('her bildirim kendi kanalından gelir', async () => {
  await kayitlar();
  assert.deepEqual(kanallar(/^(Sınav|Ödev)/), ['uniman-is']);
  assert.deepEqual(kanallar(/sonra ders$/), ['uniman-ders']);
  assert.deepEqual(kanallar(/^Günaydın/), ['uniman-ozet']);
});

// Silinmiş kanala bağlı bildirim, paketin kendi açtığı İngilizce adlı "Miscellaneous" kanalından gelir.
test('eski kanal kalkar, ona bağlı bildirimler yeni kanala geçer', async () => {
  await kayitlar();
  await setNotificationChannelAsync('uniman-reminders', { name: 'UniMan hatırlatmaları', importance: 6 });
  for (const { identifier, content, trigger } of [...scheduled.values()]) {
    const { channel, ...data } = content.data;
    await scheduleNotificationAsync({ identifier, content: { ...content, data }, trigger: { ...trigger, channelId: 'uniman-reminders' } });
  }
  await configureNotifications();
  assert.equal(channels.has('uniman-reminders'), false);
  await app().refreshOnFocus();
  assert.deepEqual(kanallar(/./).sort(), ['uniman-ders', 'uniman-is', 'uniman-ozet']);
});

test('telefonda kapatılan kanal öne gelince fark edilir, açılınca unutulur', async () => {
  assert.deepEqual(app().mutedChannels, []);
  setChannelOff('uniman-ders', true);
  setChannelOff('uniman-ozet', true);
  await app().refreshOnFocus();
  assert.deepEqual(app().mutedChannels, ['uniman-ders', 'uniman-ozet']);
  await restart();
  assert.deepEqual(app().mutedChannels, ['uniman-ders', 'uniman-ozet']);
  setChannelOff('uniman-ders', false);
  await configureNotifications();
  await app().refreshOnFocus();
  assert.deepEqual(app().mutedChannels, ['uniman-ozet']);
});

const vize = { courseId: null, title: 'Vize', kind: 'sinav', dueAt: new Date('2027-02-03T10:00:00'), leadHours: 24 };

test('kapalı türe kaydedilen hatırlatmanın gelmeyeceği söylenir', async () => {
  useAsk.setState({ queue: [] });
  setChannelOff('uniman-is', true);
  const { notifications } = await app().addReminder(vize);
  await followUpReminder(notifications);
  const [soru, ...digerleri] = useAsk.getState().queue;
  assert.equal(soru.title, 'Kaydedildi, bildirim gelmeyecek');
  assert.equal(soru.message, 'Telefonda "Sınav ve ödev" bildirimleri kapalı.');
  assert.deepEqual(digerleri, []);
});

test('ders hatırlatması yalnızca kendi türü kapalıysa uyarır', async () => {
  const dersEkle = (weekday, remindMinutes) => addClass(weekday, 'Fizik', '09:00', '10:00', { remindMinutes });
  setChannelOff('uniman-is', true);
  assert.deepEqual(await dersEkle('Pazartesi', 15), { notifications: 'ok' });
  setChannelOff('uniman-ders', true);
  assert.deepEqual(await dersEkle('Salı', 15), { notifications: 'uniman-ders' });
  assert.deepEqual(await dersEkle('Cuma', 0), { notifications: 'ok' });
});

test('uygulamanın olmayan kanal, kapalı olsa da söylenmez', async () => {
  await setNotificationChannelAsync('expo_notifications_fallback_notification_channel', { name: 'Miscellaneous', importance: 6 });
  setChannelOff('expo_notifications_fallback_notification_channel', true);
  await app().refreshOnFocus();
  assert.deepEqual(app().mutedChannels, []);
});

test('kanallar okunamazsa bildirimler yine kurulur', async () => {
  hideChannels(true);
  await kayitlar();
  assert.deepEqual(kanallar(/./).sort(), ['uniman-ders', 'uniman-is', 'uniman-ozet']);
  assert.deepEqual(app().mutedChannels, []);
});
