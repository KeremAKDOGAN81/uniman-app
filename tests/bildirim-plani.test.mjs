import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { Platform } from 'react-native';

import { addClass, app, newPhone, restart, setNow } from './helpers/app.mjs';
import { deliveredAt, scheduled, scheduledBodies, scheduleNotificationAsync } from './helpers/expo-notifications.mjs';

const GUNLER = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma'];
const sinavEkle = (title, dueAt, leadHours = 24) =>
  app().addReminder({ courseId: null, title, kind: 'sinav', dueAt: new Date(dueAt), leadHours });
const dersler = () => scheduledBodies(/sonra ders$/).length;
const sinavlar = () => scheduledBodies(/^Sınav/).length;

/** Haftada 25 ders, hepsi hatırlatmalı. */
async function yogunProgram() {
  for (const gun of GUNLER) {
    for (const saat of ['09', '11', '13', '15', '17']) await addClass(gun, `Ders ${saat}`, `${saat}:00`, `${saat}:50`, { remindMinutes: 60 });
  }
}

// 20 Ocak 2027 Çarşamba
beforeEach(async () => {
  Platform.OS = 'android';
  setNow('2027-01-20T07:00:00');
  await newPhone();
});

test("iPhone'da 60 bildirimden fazlası kurulmaz, en yakın dersler ve özetler alınır", async () => {
  Platform.OS = 'ios';
  await yogunProgram();
  assert.equal(scheduled.size, 60);
  assert.equal(deliveredAt('2027-01-20T07:30:00').length, 1);
  assert.equal(deliveredAt('2027-01-20T08:00:00')[0].body, 'Ders 09 saat 09:00');
  assert.equal(deliveredAt('2027-01-29T16:00:00').length, 1);
  assert.equal(deliveredAt('2027-02-10T08:00:00').length, 0);
});

test("Android'de yoğun program ve sınavlar birlikte dört haftanın sonuna kadar kurulur", async () => {
  await yogunProgram();
  for (let gun = 1; gun <= 20; gun++) await sinavEkle(`Sınav ${gun}`, `2027-02-${String(gun).padStart(2, '0')}T20:00:00`);
  assert.deepEqual([dersler(), sinavlar(), scheduledBodies(/^Günaydın/).length], [100, 40, 14]);
  assert.equal(deliveredAt('2027-02-16T16:00:00').length, 1);
});

test("Android'de 200 bildirimden fazlası kurulmaz", async () => {
  await yogunProgram();
  for (let gun = 0; gun < 70; gun++) await sinavEkle(`Sınav ${gun}`, new Date(2027, 1, 1 + gun, 20));
  assert.equal(scheduled.size, 200);
  assert.equal(sinavlar(), 140);
  assert.equal(deliveredAt('2027-01-20T08:00:00').length, 1);
});

test('uzaktaki sınavın yerini yoğun program almaz', async () => {
  Platform.OS = 'ios';
  await yogunProgram();
  await sinavEkle('Final', '2027-06-10T10:00:00');
  assert.deepEqual(deliveredAt('2027-06-09T10:00:00').map(({ title }) => title), ['Sınav yarın']);
  assert.equal(deliveredAt('2027-06-10T10:00:00').length, 1);
  assert.equal(scheduled.size, 60);
});

test('çok sayıda sınav da dersleri ve sabah özetini susturmaz', async () => {
  Platform.OS = 'ios';
  await yogunProgram();
  for (let gun = 1; gun <= 28; gun++) await sinavEkle(`Sınav ${gun}`, `2027-02-${String(gun).padStart(2, '0')}T20:00:00`);
  assert.equal(scheduled.size, 60);
  assert.equal(sinavlar(), 40);
  assert.equal(deliveredAt('2027-01-20T08:00:00').length, 1);
  assert.equal(deliveredAt('2027-01-21T07:30:00').length, 1);
  assert.equal(deliveredAt('2027-02-01T20:00:00')[0].title, 'Sınav hatırlatması');
});

test('dersler ve özet yer bırakıyorsa sınavların hepsi kurulur', async () => {
  Platform.OS = 'ios';
  await app().setMorningSummaryEnabled(false);
  for (let gun = 1; gun <= 28; gun++) await sinavEkle(`Sınav ${gun}`, `2027-02-${String(gun).padStart(2, '0')}T20:00:00`);
  assert.equal(sinavlar(), 56);
});

test('uygulama öne geldikçe ders hatırlatmaları ileri haftalara uzar', async () => {
  await addClass('Pazartesi', 'Fizik', '09:00', '10:00', { remindMinutes: 60 });
  assert.equal(dersler(), 4);
  assert.equal(deliveredAt('2027-02-15T08:00:00').length, 1);
  assert.equal(deliveredAt('2027-02-22T08:00:00').length, 0);
  setNow('2027-01-27T12:00:00');
  await app().refreshOnFocus();
  assert.equal(dersler(), 4);
  assert.equal(deliveredAt('2027-02-22T08:00:00').length, 1);
});

for (const [minutes, at, title] of [
  [10, '2027-01-25T08:50:00', '10 dakika sonra ders'],
  [15, '2027-01-25T08:45:00', '15 dakika sonra ders'],
  [30, '2027-01-25T08:30:00', '30 dakika sonra ders'],
  [60, '2027-01-25T08:00:00', '1 saat sonra ders'],
  [180, '2027-01-25T06:00:00', '3 saat sonra ders'],
]) {
  test(`dersten ${minutes} dakika önce "${title}" gelir`, async () => {
    await addClass('Pazartesi', 'Fizik', '09:00', '10:00', { remindMinutes: minutes });
    assert.deepEqual(deliveredAt(at).map((item) => [item.title, item.body]), [[title, 'Fizik saat 09:00']]);
  });
}

test('gece yarısından önceye düşen hatırlatma bir gün önce gelir', async () => {
  await addClass('Perşembe', 'Nöbet', '01:30', '03:00', { remindMinutes: 180 });
  assert.equal(deliveredAt('2027-01-20T22:30:00')[0].body, 'Nöbet saat 01:30');
});

// Android tam saat izni yokken bildirimi bir saate kadar geciktirebiliyor.
test('geciken bildirim, o arada uygulama açılınca silinmez', async () => {
  await addClass('Pazartesi', 'Fizik', '09:00', '10:00', { remindMinutes: 60 });
  await sinavEkle('Quiz', '2027-01-25T08:10:00', 0);
  setNow('2027-01-25T08:20:00');
  await restart();
  assert.equal(deliveredAt('2027-01-25T07:30:00').length, 1);
  assert.equal(deliveredAt('2027-01-25T08:00:00').length, 1);
  assert.equal(deliveredAt('2027-01-25T08:10:00').length, 1);

  await app().removeScheduleItem(app().slots[0].id);
  assert.equal(deliveredAt('2027-01-25T08:00:00').length, 0);
});

// Güç tasarrufunda gecikmenin üst sınırı yok; bildirim işe yaradığı sürece beklemeli.
test('geciken bildirim sınavın ve dersin saatine kadar silinmez, sonra silinir', async () => {
  await addClass('Pazartesi', 'Fizik', '09:00', '10:00', { remindMinutes: 180 });
  await sinavEkle('Vize', '2027-01-26T10:00:00');
  setNow('2027-01-25T08:50:00');
  await restart();
  assert.equal(deliveredAt('2027-01-25T06:00:00').length, 1);
  setNow('2027-01-26T09:50:00');
  await restart();
  assert.deepEqual(deliveredAt('2027-01-25T10:00:00').map(({ title }) => title), ['Sınav yarın']);
  assert.equal(deliveredAt('2027-01-25T06:00:00').length, 0);
  setNow('2027-01-26T10:10:00');
  await restart();
  assert.equal(deliveredAt('2027-01-25T10:00:00').length, 0);
});

test('geciken bildirim, dersin adı değişince silinmez, saati değişince silinir', async () => {
  await addClass('Pazartesi', 'Fizik', '09:00', '10:00', { remindMinutes: 60 });
  setNow('2027-01-25T08:20:00');
  await app().updateCourse(app().courses[0].id, { name: 'Fizik I' });
  assert.equal(deliveredAt('2027-01-25T08:00:00').length, 1);
  assert.equal(deliveredAt('2027-02-01T08:00:00')[0].body, 'Fizik I saat 09:00');

  const { id, courseId, ...saat } = app().slots[0];
  await app().updateScheduleItem(id, courseId, { ...saat, startTime: '09:10' });
  assert.equal(deliveredAt('2027-01-25T08:00:00').length, 0);
});

test('zamanı geçmiş bildirim yeniden kurulmaz', async () => {
  await addClass('Pazartesi', 'Fizik', '09:00', '10:00', { remindMinutes: 60 });
  setNow('2027-01-25T08:20:00');
  scheduled.clear();
  await restart();
  assert.equal(deliveredAt('2027-01-25T08:00:00').length, 0);
  assert.equal(deliveredAt('2027-02-01T08:00:00').length, 1);
});

test('eski sürümün her hafta tekrarlayan bildirimi kalkar, ders bir kez haber verir', async () => {
  await addClass('Pazartesi', 'Fizik', '09:00', '10:00', { remindMinutes: 60 });
  await scheduleNotificationAsync({
    content: { title: '1 saat sonra ders', body: 'Fizik saat 09:00' },
    trigger: { type: 'weekly', weekday: 2, hour: 8, minute: 0 },
  });
  assert.equal(deliveredAt('2027-01-25T08:00:00').length, 2);
  await restart();
  assert.equal(deliveredAt('2027-01-25T08:00:00').length, 1);
});

/** Yapıldı işaretli sınavı formdan geçirir gibi günceller. */
async function yapilmisSinaviDegistir(changes) {
  await sinavEkle('Vize', '2027-02-03T10:00:00');
  const { id, courseId, title, kind, leadHours, dueAt } = app().reminders[0];
  await app().toggleReminder(id);
  assert.equal(sinavlar(), 0);
  await app().updateReminder(id, { courseId, title, kind, leadHours, dueAt: new Date(dueAt), ...changes });
  return app().reminders[0].done;
}

test('yapılmış sınav yeni tarihe alınınca yeniden açılır ve bildirimi kurulur', async () => {
  assert.equal(await yapilmisSinaviDegistir({ dueAt: new Date('2027-02-10T10:00:00') }), false);
  assert.deepEqual(deliveredAt('2027-02-09T10:00:00').map(({ title }) => title), ['Sınav yarın']);
  assert.equal(deliveredAt('2027-02-10T10:00:00').length, 1);
});

test('yapılmış sınavın yalnız adı ya da haber verme süresi değişince yapılmış kalır', async () => {
  assert.equal(await yapilmisSinaviDegistir({ title: 'Ara sınav', leadHours: 1 }), true);
  assert.equal(sinavlar(), 0);
});

test('yapılmış sınav geçmiş bir güne alınınca yapılmış kalır', async () => {
  assert.equal(await yapilmisSinaviDegistir({ dueAt: new Date('2027-01-18T10:00:00') }), true);
});
