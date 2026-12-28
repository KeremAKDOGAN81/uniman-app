import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { addClass, app, newPhone, restart, setNow } from './helpers/app.mjs';
import { deliveredAt, refuse, scheduled, scheduledBodies, setPermission, timesAsked } from './helpers/expo-notifications.mjs';
import { rawExec } from './helpers/expo-sqlite.mjs';

const dersler = () => [...new Set(scheduledBodies(/sonra ders$/))];
const sinavlar = () => scheduledBodies(/^Sınav/);
const SINAV = '2027-02-03T10:00:00';

async function kayitlar() {
  await addClass('Pazartesi', 'Fizik', '09:00', '10:00', { remindHours: 1 });
  await app().addReminder({ courseId: app().courses[0].id, title: 'Fizik vizesi', kind: 'sinav', dueAt: new Date(SINAV), leadHours: 24 });
}

// Kesinti, verinin değişip bildirime sıra gelmeden uygulamanın kapanmasıdır: veri elle değişir, uygulama yeniden açılır.
beforeEach(async () => {
  setNow('2027-01-20T10:00:00');
  await newPhone();
});

test('yarıda kalan silmenin bildirimleri açılışta kalkar', async () => {
  await kayitlar();
  rawExec('DELETE FROM courses');
  await restart();
  assert.deepEqual([dersler(), sinavlar()], [[], []]);
});

test('yarıda kalan değişikliğin bildirimi açılışta yenilenir', async () => {
  await kayitlar();
  rawExec(`UPDATE courses SET name = 'Fizik I'; UPDATE tasks SET title = 'Telafi'`);
  await restart();
  assert.deepEqual(dersler(), ['Fizik I saat 09:00']);
  assert.match(deliveredAt(SINAV)[0].body, /^Telafi/);
  assert.equal(sinavlar().length, 2);

  // Pazartesiden salıya
  rawExec('UPDATE class_slots SET weekday = 2');
  await restart();
  assert.equal(deliveredAt('2027-01-25T08:00:00').length, 0);
  assert.equal(deliveredAt('2027-01-26T08:00:00').length, 1);
});

test('telefonda kaybolan bildirimler açılışta bir kez kurulur', async () => {
  await kayitlar();
  scheduled.clear();
  await restart();
  assert.deepEqual([dersler().length, sinavlar().length], [1, 2]);
});

test('açılış ve öne gelme bildirim izni penceresini açmaz', async () => {
  await kayitlar();
  setPermission('denied');
  await restart();
  setNow('2027-01-21T10:00:00');
  await app().refreshOnFocus();
  assert.equal(timesAsked(), 0);
});

test('izin, hatırlatmalı kayıt eklenince ve sabah özeti açılınca istenir', async () => {
  setPermission('denied');
  await app().setMorningSummaryEnabled(false);
  assert.equal(timesAsked(), 0);
  await app().addReminder({ courseId: null, title: 'Vize', kind: 'sinav', dueAt: new Date(SINAV), leadHours: 0 });
  assert.equal(timesAsked(), 1);
  setPermission('denied');
  await app().setMorningSummaryEnabled(true);
  assert.equal(timesAsked(), 1);
});

test('silmek ve sabah özetini kapatmak izin penceresini açmaz', async () => {
  await kayitlar();
  setPermission('denied');
  await app().setMorningSummaryEnabled(false);
  await app().removeScheduleItem(app().slots[0].id);
  assert.equal(timesAsked(), 0);
});

test('telefonun kabul etmediği bildirim diğerlerini durdurmaz', async () => {
  refuse(/^Fizik vizesi/);
  await kayitlar();
  assert.deepEqual([dersler().length, sinavlar().length], [1, 0]);
  refuse(/^Fizik saat/);
  scheduled.clear();
  await restart();
  assert.deepEqual([dersler().length, sinavlar().length], [0, 2]);
  assert.equal(scheduledBodies(/^Günaydın/).length, 2);
});

test('izin telefon ayarından açılıp dönülünce eksik bildirimler hemen kurulur', async () => {
  setPermission('denied');
  await kayitlar();
  await app().refreshOnFocus();
  assert.deepEqual([dersler(), sinavlar()], [[], []]);
  setPermission('granted');
  await app().refreshOnFocus();
  assert.deepEqual([dersler().length, sinavlar().length], [1, 2]);
  const before = [...scheduled.values()];
  await app().refreshOnFocus();
  assert.ok([...scheduled.values()].every((request, index) => request === before[index]));
});

test('izin sonradan kapatılınca kayıtlı bildirimler unutulmaz', async () => {
  await kayitlar();
  setPermission('denied');
  await restart();
  setPermission('granted');
  await restart();
  assert.deepEqual([dersler().length, sinavlar().length], [1, 2]);
});

test('bildirim izni sonradan açılınca ders de sınav da kurulur', async () => {
  setPermission('denied');
  await kayitlar();
  assert.deepEqual([dersler(), sinavlar()], [[], []]);
  setPermission('granted');
  await restart();
  assert.deepEqual([dersler().length, sinavlar().length], [1, 2]);
});

test('sağlam bildirimler açılışta yeniden kurulmaz', async () => {
  await kayitlar();
  const before = [...scheduled.values()];
  await restart();
  assert.equal(scheduled.size, before.length);
  assert.ok([...scheduled.values()].every((request, index) => request === before[index]));
});
