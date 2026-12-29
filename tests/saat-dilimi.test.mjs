import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { dueLabel } from '@/lib/dayLine';
import { findNextExam } from '@/lib/homeInsights';
import { addClass, app, exportBackup, newPhone, restart, setNow } from './helpers/app.mjs';
import { deliveredAt, scheduledBodies } from './helpers/expo-notifications.mjs';

/** Telefonun saat dilimi. */
const goTo = (zone) => {
  process.env.TZ = zone;
};
const POLONYA = 'Europe/Warsaw';
const TURKIYE = 'Europe/Istanbul';

const sinavEkle = (dueAt, title = 'Fizik vizesi', leadHours = 24) =>
  app().addReminder({ courseId: null, title, kind: 'sinav', dueAt: new Date(dueAt), leadHours });
const gorunen = () => dueLabel(app().reminders[0].dueAt, new Date()).detail;

beforeEach(async () => {
  goTo(POLONYA);
  setNow('2027-01-11T08:00:00');
  await newPhone();
});

for (const [season, now, exam] of [
  ['kışın', '2027-01-11T08:00:00', '2027-01-14T10:00:00'],
  ['yazın', '2027-06-07T08:00:00', '2027-06-10T10:00:00'],
]) {
  test(`Polonya'da yazılan 10:00 sınavı ${season} Türkiye'de de 10:00`, async () => {
    setNow(now);
    await sinavEkle(exam);
    assert.equal(gorunen(), '10:00, 3 gün sonra');
    goTo(TURKIYE);
    await restart();
    assert.equal(gorunen(), '10:00, 3 gün sonra');
  });
}

test('ülke değişip uygulama öne gelince bildirimler yeni saate kurulur', async () => {
  await addClass('Perşembe', 'Kimya', '14:00', '15:00', { remindMinutes: 60 });
  await sinavEkle('2027-01-14T10:00:00');
  goTo(TURKIYE);
  assert.equal(deliveredAt('2027-01-14T10:00:00').length, 0, 'öne gelmeden eski ülkenin saatinde');
  await app().refreshOnFocus();
  assert.match(deliveredAt('2027-01-14T10:00:00')[0].body, /^Fizik vizesi — .*10:00$/);
  assert.equal(deliveredAt('2027-01-13T10:00:00')[0].title, 'Sınav yarın');
  assert.equal(deliveredAt('2027-01-14T13:00:00')[0].title, '1 saat sonra ders');
  assert.equal(scheduledBodies(/^Sınav/).length, 2, 'eskileri kalmaz');
});

test('düzenlenen sınavın saati de ülkeden bağımsız kalır', async () => {
  await sinavEkle('2027-01-14T10:00:00');
  await app().updateReminder(app().reminders[0].id, { ...app().reminders[0], dueAt: new Date('2027-01-14T09:05:00') });
  goTo(TURKIYE);
  assert.equal(app().reminders[0].dueAt, '2027-01-14T09:05:00');
  assert.equal(gorunen(), '09:05, 3 gün sonra');
});

test('Polonya\'da alınan yedek Türkiye\'de aynı saatle açılır', async () => {
  await sinavEkle('2027-01-14T10:00:00');
  const backup = exportBackup();
  goTo(TURKIYE);
  await newPhone();
  await app().importBackup(backup);
  assert.equal(gorunen(), '10:00, 3 gün sonra');
  assert.equal(deliveredAt('2027-01-14T10:00:00').length, 1);
});

test('UTC yazılı eski yedek telefonun saatine çevrilir, zaman sırası bozulmaz', async () => {
  await sinavEkle('2027-01-14T10:30:00', 'Sonraki');
  await sinavEkle('2027-01-15T10:00:00', 'En son');
  await sinavEkle('2027-01-16T10:00:00', 'İlk');
  const backup = JSON.parse(exportBackup());
  const at = (title, dueAt) => { backup.reminders.find((item) => item.title === title).dueAt = dueAt; };
  // Çevrilmeseydi yazı sırasında 09:15Z, 10:00'dan önce gelirdi; Polonya'da 10:15'tir.
  at('İlk', '2027-01-14T10:00:00');
  at('Sonraki', '2027-01-14T09:15:00.000Z');
  at('En son', '2027-01-14T10:30:00+01:00');
  await newPhone();
  await app().importBackup(JSON.stringify(backup));
  assert.deepEqual(app().reminders.map(({ title, dueAt }) => [title, dueAt]), [
    ['İlk', '2027-01-14T10:00:00'],
    ['Sonraki', '2027-01-14T10:15:00'],
    ['En son', '2027-01-14T10:30:00'],
  ]);
  assert.equal(findNextExam(app().reminders, new Date()).title, 'İlk');
});

test('not yazıldığı anla kalır', async () => {
  await app().addNote({ courseId: null, title: 'Özet', body: '', imageUri: '' });
  assert.equal(app().notes[0].createdAt, '2027-01-11T07:00:00.000Z');
  const backup = exportBackup();
  await app().importBackup(backup);
  assert.equal(app().notes[0].createdAt, '2027-01-11T07:00:00.000Z');
});
