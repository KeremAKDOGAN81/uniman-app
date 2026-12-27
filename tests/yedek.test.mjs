import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { addClass, app, exportBackup, newPhone, restart, setNow } from './helpers/app.mjs';
import { deliveredAt, scheduled } from './helpers/expo-notifications.mjs';

const KEYS = ['terms', 'courses', 'slots', 'absences', 'finalPlans', 'reminders', 'notes', 'activeTermId'];
/** Bildirim numaraları telefona özgüdür, karşılaştırılmaz. */
const veri = () => JSON.parse(JSON.stringify(KEYS.map((key) => app()[key]), (key, value) => (key === 'notificationId' ? undefined : value)));

async function doluTelefon() {
  await addClass('Pazar', 'Fizik', '09:00', '10:00', { remindHours: 1 });
  const guz = app().courses[0];
  await app().updateCourse(guz.id, { credits: 5, letter: 'FF', absenceLimit: 4 });
  await app().addAbsence(guz.id, '2026-09-28');
  await app().addAbsence(guz.id, null);
  await app().saveFinalPlan({ courseId: guz.id, passing: 60, midtermScore: 40, midtermWeight: 30, extras: [{ score: 80, weight: 10 }] });
  await app().addNote({ courseId: guz.id, title: 'Özet', body: 'x', imageUri: '' });
  await app().startTerm({ name: '2026-2027 Bahar', startsOn: '2027-02-08', endsOn: null });
  await addClass('Pazartesi', 'Fizik', '11:00', '12:00', { remindHours: 1 });
  await app().updateCourse(app().courses[0].id, { repeatsId: guz.id });
  await app().addReminder({ courseId: null, title: 'Burs', kind: 'odev', dueAt: new Date('2026-11-01T10:00:00'), leadHours: 0 });
}

beforeEach(async () => {
  setNow('2026-10-01T10:00:00');
  await newPhone();
});

test('yedek boş telefona aynen döner, bildirimler yeniden kurulur', async () => {
  await doluTelefon();
  const before = veri();
  const backup = exportBackup();
  assert.deepEqual(JSON.parse(backup).slots.map((slot) => slot.weekday).sort(), [1, 7]);

  await newPhone();
  await addClass('Salı', 'Silinecek', '09:00', '10:00', { remindHours: 1 });
  await app().importBackup(backup);
  await restart();

  assert.deepEqual(veri(), before);
  const weekly = [...scheduled.values()].filter(({ trigger }) => trigger.type === 'weekly').map(({ content }) => content.body);
  assert.deepEqual(weekly, ['Fizik saat 11:00']);
  assert.equal(deliveredAt('2026-11-01T10:00:00').length, 1);
});

for (const [name, spoil, message] of [
  ['olmayan derse bağlı not', (data) => { data.notes[0].courseId = 999; }, /./],
  ['başlığı eksik not', (data) => { delete data.notes[0].title; }, /./],
  ['geçersiz gün', (data) => { data.slots[0].weekday = 9; }, /./],
  ['olmayan etkin dönem', (data) => { data.activeTermId = 999; }, /./],
  ['eski sürüm', (data) => { data.version = 1; }, /^Bu dosya UniMan yedeği değil ya da eski bir deneme sürümünden\.$/],
  ['yeni sürüm', (data) => { data.version = 3; }, /^Bu yedek UniMan'ın daha yeni bir sürümünden\. Önce uygulamayı güncelle\.$/],
]) {
  test(`${name} içeren yedek telefondaki veriyi değiştirmez`, async () => {
    await doluTelefon();
    const backup = JSON.parse(exportBackup());
    spoil(backup);
    await newPhone();
    await addClass('Salı', 'Bugünkü', '09:00', '10:00', { remindHours: 1 });
    const before = veri();

    await assert.rejects(app().importBackup(JSON.stringify(backup)), { message });

    assert.deepEqual(veri(), before);
    await restart();
    assert.deepEqual(veri(), before);
    assert.ok(scheduled.has(app().slots[0].notificationId), 'ders hatırlatması kurulu kalmalı');
  });
}
