import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { useAppStore } from '@/store/useAppStore';
import { addClass, app, newPhone, restart, setNow } from './helpers/app.mjs';
import { deliveredAt, scheduled, scheduleNotificationAsync } from './helpers/expo-notifications.mjs';

// 21 Aralık 2026 Pazartesi
beforeEach(async () => {
  setNow('2026-12-21T12:00:00');
  await newPhone();
  await addClass('Pazartesi', 'Fizik', '09:00', '10:00');
  await addClass('Pazartesi', 'Kimya', '11:00', '13:00');
  await addClass('Salı', 'Tarih', '10:00', '11:00');
  await addClass('Cuma', 'Biyoloji', '13:00', '14:00');
});

const morning = (day) => deliveredAt(`${day}T07:30:00`).map(({ title, body }) => `${title} | ${body}`);

test('uygulama bir daha açılmasa da her sabah o günün dersleri gelir', () => {
  assert.deepEqual(morning('2026-12-22'), ['Günaydın — 1 ders | Bugün 1 dersin var. İlk ders: Tarih saat 10:00.']);
  assert.deepEqual(morning('2026-12-25'), ['Günaydın — 1 ders | Bugün 1 dersin var. İlk ders: Biyoloji saat 13:00.']);
  assert.deepEqual(morning('2026-12-28'), ['Günaydın — 2 ders | Bugün 2 dersin var. İlk ders: Fizik saat 09:00.']);
});

test('dersi de sınavı da olmayan sabah özet gelmez', () => {
  assert.deepEqual(morning('2026-12-23'), []);
  assert.deepEqual(morning('2026-12-26'), []);
});

test('gece açılınca o sabahın özeti de kurulur', async () => {
  setNow('2026-12-22T01:00:00');
  await restart();
  assert.deepEqual(morning('2026-12-22'), ['Günaydın — 1 ders | Bugün 1 dersin var. İlk ders: Tarih saat 10:00.']);
});

test('hiç kapatılmayan uygulamada özet, öne gelince ileri günlere uzar', async () => {
  assert.deepEqual(morning('2027-01-26'), []);
  setNow('2026-12-30T10:00:00');
  await app().refreshOnFocus();
  assert.deepEqual(morning('2027-01-26'), ['Günaydın — 1 ders | Bugün 1 dersin var. İlk ders: Tarih saat 10:00.']);
  setNow('2027-01-04T00:30:00');
  await app().refreshOnFocus();
  assert.equal(morning('2027-01-04').length, 1);
});

test('kayıtlar açılışta okunamadıysa öne gelmek dolu özetleri silmez', async () => {
  const before = morning('2026-12-28');
  setNow('2026-12-23T10:00:00');
  // app/_layout.tsx, yükleme hata verince yalnızca `ready` değerini açar.
  useAppStore.setState({ ...useAppStore.getInitialState(), ready: true });
  await app().refreshOnFocus();
  assert.deepEqual(morning('2026-12-28'), before);
});

test('sınava kalan süre özetin geleceği sabaha göre yazılır, geçmiş sınav yazılmaz', async () => {
  await app().addReminder({ title: 'Fizik vize', kind: 'sinav', dueAt: new Date('2026-12-26T10:00:00'), courseId: null, leadHours: 0 });
  assert.match(morning('2026-12-22')[0], /Sıradaki sınav: Fizik vize \(4 gün 2 saat\)\.$/);
  assert.match(morning('2026-12-25')[0], /Sıradaki sınav: Fizik vize \(1 gün 2 saat\)\.$/);
  assert.doesNotMatch(morning('2026-12-28')[0], /sınav/);
});

const ekle = (title, kind, dueAt) => app().addReminder({ title, kind, dueAt: new Date(dueAt), courseId: null, leadHours: 0 });

test('dersi olmayan günün sınavı ve ödevi söylenir', async () => {
  await ekle('Fizik vize', 'sinav', '2026-12-26T10:00:00');
  await ekle('Rapor', 'odev', '2026-12-24T23:59:00');
  assert.deepEqual(morning('2026-12-26'), ['Günaydın — 1 sınav | Sınav: Fizik vize saat 10:00.']);
  assert.deepEqual(morning('2026-12-24'), ['Günaydın — 1 ödev | Ödev: Rapor saat 23:59. Sıradaki sınav: Fizik vize (2 gün 2 saat).']);
});

test('günün sınavları, ödevleri ve dersleri birlikte söylenir, önce sınavlar', async () => {
  await ekle('Rapor', 'odev', '2026-12-28T09:00:00');
  await ekle('Tarih vize', 'sinav', '2026-12-28T15:00:00');
  await ekle('Fizik vize', 'sinav', '2026-12-28T10:00:00');
  await ekle('Kimya vize', 'sinav', '2026-12-29T10:00:00');
  assert.deepEqual(morning('2026-12-28'), [
    'Günaydın — 2 sınav, 1 ödev, 2 ders | Sınav: Fizik vize saat 10:00. Sınav: Tarih vize saat 15:00. Ödev: Rapor saat 09:00. ' +
      'Bugün 2 dersin var. İlk ders: Fizik saat 09:00.',
  ]);
});

test('yapılmış ödev ve özetten önce kalan iş söylenmez', async () => {
  await ekle('Rapor', 'odev', '2026-12-24T12:00:00');
  await ekle('Deney', 'odev', '2026-12-24T06:00:00');
  assert.deepEqual(morning('2026-12-24'), ['Günaydın — 1 ödev | Ödev: Rapor saat 12:00.']);
  await app().toggleReminder(app().reminders.find(({ title }) => title === 'Rapor').id);
  assert.deepEqual(morning('2026-12-24'), []);
});

test('tatildeki ve dönem bittikten sonraki sınav söylenir, o günün dersleri söylenmez', async () => {
  await ekle('Final', 'sinav', '2027-01-04T14:00:00');
  await ekle('Bütünleme', 'sinav', '2027-01-18T14:00:00');
  await app().addHoliday({ name: 'Ara tatil', startsOn: '2027-01-04', endsOn: '2027-01-05' });
  await app().updateTerm(app().activeTermId, { name: app().terms[0].name, startsOn: null, endsOn: '2027-01-08' });
  assert.deepEqual(morning('2027-01-04'), ['Günaydın — 1 sınav | Sınav: Final saat 14:00.']);
  assert.deepEqual(morning('2027-01-05'), []);
  assert.deepEqual(morning('2027-01-18'), ['Günaydın — 1 sınav | Sınav: Bütünleme saat 14:00.']);
});

test('eski sürümün her gün tekrarlanan bildirimi güncellemede kaldırılır', async () => {
  await scheduleNotificationAsync({
    identifier: 'uniman-morning-summary',
    content: { title: 'eski', body: 'eski' },
    trigger: { type: 'daily', hour: 7, minute: 30 },
  });
  await restart();
  assert.equal(morning('2026-12-22').length, 1);
  assert.doesNotMatch(morning('2026-12-22')[0], /eski/);
});

test('sabah özeti kapatılınca hiç bildirim kalmaz', async () => {
  await app().setMorningSummaryEnabled(false);
  assert.equal(scheduled.size, 0);
});
