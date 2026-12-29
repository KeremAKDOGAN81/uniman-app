import assert from 'node:assert/strict';
import { beforeEach, mock, test } from 'node:test';
import { Linking, Platform } from 'react-native';

import { answer, useAsk } from '@/lib/ask';
import { checkPermission, explainMissingNotifications, sendTest } from '@/lib/notificationHelp';
import { configureNotifications } from '@/lib/notifications';
import { useToast } from '@/lib/toast';
import { addClass, app, newPhone, setNow } from './helpers/app.mjs';
import { breakService, channels, refuse, scheduled, setChannelOff, setPermission, shown, timesAsked } from './helpers/expo-notifications.mjs';

const sorular = () => useAsk.getState().queue.map(({ title }) => title);
const mesaj = () => useToast.getState().message;

/** Telefonun ayarlarını kaç kez açtı. */
let ayarlar;

// 25 Ocak 2027 Pazartesi
beforeEach(async () => {
  Platform.OS = 'android';
  setNow('2027-01-25T07:00:00');
  useAsk.setState({ queue: [] });
  useToast.getState().hide();
  ayarlar = mock.method(Linking, 'openSettings', async () => {});
  await newPhone();
  await configureNotifications();
});

test('deneme bildirimi hemen gelir, kurulu olanlara dokunmaz', async () => {
  await addClass('Pazartesi', 'Fizik', '09:00', '10:00', { remindMinutes: 60 });
  const once = [...scheduled.keys()];
  await sendTest();
  await sendTest();
  assert.deepEqual([...shown.values()].map(({ content }) => content.title), ['Deneme bildirimi']);
  assert.deepEqual([...scheduled.keys()], once);
  assert.equal(mesaj(), 'Deneme bildirimi gönderildi');
  assert.deepEqual(sorular(), []);
  useToast.getState().hide();
});

test("iPhone'da da gelir", async () => {
  Platform.OS = 'ios';
  await sendTest();
  assert.equal(shown.size, 1);
  useToast.getState().hide();
});

test('izin yoksa istenir, verilmezse ayarları açmak önerilir', async () => {
  setPermission('denied');
  await sendTest();
  assert.equal(timesAsked(), 1);
  assert.equal(shown.size, 0);
  assert.equal(mesaj(), null);
  assert.deepEqual(sorular(), ['Bildirimler kapalı']);
  const [soru] = useAsk.getState().queue;
  answer(soru.id, soru.answers.find(({ text }) => text === 'Ayarları aç'));
  assert.equal(ayarlar.mock.callCount(), 1);
});

test('izin yeni açıldıysa eksik hatırlatmalar da kurulur', async () => {
  setPermission('denied');
  await addClass('Pazartesi', 'Fizik', '09:00', '10:00', { remindMinutes: 60 });
  assert.equal(scheduled.size, 0);
  setPermission('granted');
  await sendTest();
  assert.ok(scheduled.size > 0);
  useToast.getState().hide();
});

test('bir tür kapatılmışsa açık olandan gönderilir, kapalı olanın adı söylenir', async () => {
  setChannelOff('uniman-is', true);
  await sendTest();
  assert.deepEqual([...shown.values()].map(({ trigger }) => trigger.channelId), ['uniman-ders']);
  const [soru] = useAsk.getState().queue;
  assert.equal(soru.title, 'Deneme bildirimi gönderildi');
  assert.match(soru.message, /^Telefonda kapattıkların gelmez: Sınav ve ödev\./);
});

test('tür kapatılmışken izne bakınca her şey açık denmez', async () => {
  for (const id of channels.keys()) setChannelOff(id, true);
  await checkPermission();
  assert.equal(mesaj(), null);
  assert.deepEqual(sorular(), ['Bazı bildirimler kapalı']);
  for (const id of channels.keys()) setChannelOff(id, false);
  await checkPermission();
  assert.equal(mesaj(), 'Bildirimler açık');
  useToast.getState().hide();
});

test('tür kapatılmışken gelmeyen bildirim için pil ayarı suçlanmaz', async () => {
  setChannelOff('uniman-ders', true);
  await app().refreshOnFocus();
  explainMissingNotifications();
  const [soru] = useAsk.getState().queue;
  assert.match(soru.message, /Dersler/);
  assert.doesNotMatch(soru.message, /Pil/);
});

test('bütün türler kapatılmışsa gönderildi denmez', async () => {
  for (const id of channels.keys()) setChannelOff(id, true);
  await sendTest();
  assert.equal(shown.size, 0);
  assert.equal(mesaj(), null);
  assert.deepEqual(sorular(), ['Bildirimler kapalı']);
});

test('telefon kabul etmezse ya da cevap vermezse söylenir', async () => {
  refuse(/./);
  await sendTest();
  refuse(undefined);
  breakService(true);
  await sendTest();
  assert.equal(mesaj(), null);
  assert.deepEqual(sorular(), ['Deneme bildirimi gönderilemedi', 'Deneme bildirimi gönderilemedi']);
});

test('bildirimi gelmeyene pil ayarı anlatılır, telefonun ayarları açılabilir', () => {
  explainMissingNotifications();
  const [soru] = useAsk.getState().queue;
  assert.match(soru.message, /Pil/);
  answer(soru.id, soru.answers.find(({ text }) => text === 'Ayarları aç'));
  assert.equal(ayarlar.mock.callCount(), 1);
});
