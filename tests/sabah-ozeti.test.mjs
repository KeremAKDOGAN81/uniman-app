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
  assert.match(morning('2026-12-23')[0], /^Bugün ders yok/);
});

test('gece açılınca o sabahın özeti de kurulur', async () => {
  setNow('2026-12-22T01:00:00');
  await restart();
  assert.deepEqual(morning('2026-12-22'), ['Günaydın — 1 ders | Bugün 1 dersin var. İlk ders: Tarih saat 10:00.']);
});

test('hiç kapatılmayan uygulamada özet, öne gelince günde bir kez yenilenir', async () => {
  assert.deepEqual(morning('2027-01-11'), []);
  setNow('2026-12-30T10:00:00');
  await app().refreshOnFocus();
  assert.deepEqual(morning('2027-01-11'), ['Günaydın — 2 ders | Bugün 2 dersin var. İlk ders: Fizik saat 09:00.']);
  scheduled.clear();
  await app().refreshOnFocus();
  assert.equal(scheduled.size, 0);
  setNow('2026-12-31T00:30:00');
  await app().refreshOnFocus();
  assert.equal(morning('2026-12-31').length, 1);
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
