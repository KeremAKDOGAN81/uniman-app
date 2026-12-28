import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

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
    for (const saat of ['09', '11', '13', '15', '17']) await addClass(gun, `Ders ${saat}`, `${saat}:00`, `${saat}:50`, { remindHours: 1 });
  }
}

// 20 Ocak 2027 Çarşamba
beforeEach(async () => {
  setNow('2027-01-20T07:00:00');
  await newPhone();
});

test('60 bildirimden fazlası kurulmaz, en yakın dersler ve özetler alınır', async () => {
  await yogunProgram();
  assert.equal(scheduled.size, 60);
  assert.equal(deliveredAt('2027-01-20T07:30:00').length, 1);
  assert.equal(deliveredAt('2027-01-20T08:00:00')[0].body, 'Ders 09 saat 09:00');
  assert.equal(deliveredAt('2027-01-29T16:00:00').length, 1);
  assert.equal(deliveredAt('2027-02-10T08:00:00').length, 0);
});

test('uzaktaki sınavın yerini yoğun program almaz', async () => {
  await yogunProgram();
  await sinavEkle('Final', '2027-06-10T10:00:00');
  assert.deepEqual(deliveredAt('2027-06-09T10:00:00').map(({ title }) => title), ['Sınav yarın']);
  assert.equal(deliveredAt('2027-06-10T10:00:00').length, 1);
  assert.equal(scheduled.size, 60);
});

test('çok sayıda sınav da dersleri ve sabah özetini susturmaz', async () => {
  await yogunProgram();
  for (let gun = 1; gun <= 28; gun++) await sinavEkle(`Sınav ${gun}`, `2027-02-${String(gun).padStart(2, '0')}T20:00:00`);
  assert.equal(scheduled.size, 60);
  assert.equal(sinavlar(), 40);
  assert.equal(deliveredAt('2027-01-20T08:00:00').length, 1);
  assert.equal(deliveredAt('2027-01-21T07:30:00').length, 1);
  assert.equal(deliveredAt('2027-02-01T20:00:00')[0].title, 'Sınav hatırlatması');
});

test('dersler ve özet yer bırakıyorsa sınavların hepsi kurulur', async () => {
  await app().setMorningSummaryEnabled(false);
  for (let gun = 1; gun <= 28; gun++) await sinavEkle(`Sınav ${gun}`, `2027-02-${String(gun).padStart(2, '0')}T20:00:00`);
  assert.equal(sinavlar(), 56);
});

test('uygulama öne geldikçe ders hatırlatmaları ileri haftalara uzar', async () => {
  await addClass('Pazartesi', 'Fizik', '09:00', '10:00', { remindHours: 1 });
  assert.equal(dersler(), 4);
  assert.equal(deliveredAt('2027-02-15T08:00:00').length, 1);
  assert.equal(deliveredAt('2027-02-22T08:00:00').length, 0);
  setNow('2027-01-27T12:00:00');
  await app().refreshOnFocus();
  assert.equal(dersler(), 4);
  assert.equal(deliveredAt('2027-02-22T08:00:00').length, 1);
});

test('gece yarısından önceye düşen hatırlatma bir gün önce gelir', async () => {
  await addClass('Perşembe', 'Nöbet', '01:30', '03:00', { remindHours: 3 });
  assert.equal(deliveredAt('2027-01-20T22:30:00')[0].body, 'Nöbet saat 01:30');
});

// Android tam saat izni yokken bildirimi bir saate kadar geciktirebiliyor.
test('geciken bildirim, o arada uygulama açılınca silinmez', async () => {
  await addClass('Pazartesi', 'Fizik', '09:00', '10:00', { remindHours: 1 });
  await sinavEkle('Quiz', '2027-01-25T08:10:00', 0);
  setNow('2027-01-25T08:20:00');
  await restart();
  assert.equal(deliveredAt('2027-01-25T07:30:00').length, 1);
  assert.equal(deliveredAt('2027-01-25T08:00:00').length, 1);
  assert.equal(deliveredAt('2027-01-25T08:10:00').length, 1);

  await app().removeScheduleItem(app().slots[0].id);
  assert.equal(deliveredAt('2027-01-25T08:00:00').length, 0);
});

test('zamanı geçmiş bildirim yeniden kurulmaz', async () => {
  await addClass('Pazartesi', 'Fizik', '09:00', '10:00', { remindHours: 1 });
  setNow('2027-01-25T08:20:00');
  scheduled.clear();
  await restart();
  assert.equal(deliveredAt('2027-01-25T08:00:00').length, 0);
  assert.equal(deliveredAt('2027-02-01T08:00:00').length, 1);
});

test('eski sürümün her hafta tekrarlayan bildirimi kalkar, ders bir kez haber verir', async () => {
  await addClass('Pazartesi', 'Fizik', '09:00', '10:00', { remindHours: 1 });
  await scheduleNotificationAsync({
    content: { title: '1 saat sonra ders', body: 'Fizik saat 09:00' },
    trigger: { type: 'weekly', weekday: 2, hour: 8, minute: 0 },
  });
  assert.equal(deliveredAt('2027-01-25T08:00:00').length, 2);
  await restart();
  assert.equal(deliveredAt('2027-01-25T08:00:00').length, 1);
});
