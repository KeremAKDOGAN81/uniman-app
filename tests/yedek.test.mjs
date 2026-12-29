import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { addClass, app, exportBackup, newPhone, restart, setNow } from './helpers/app.mjs';
import { deliveredAt, scheduledBodies } from './helpers/expo-notifications.mjs';

const KEYS = ['terms', 'holidays', 'calc', 'letterScale', 'courses', 'slots', 'absences', 'finalPlans', 'reminders', 'notes', 'activeTermId'];
const veri = () => JSON.parse(JSON.stringify(KEYS.map((key) => app()[key])));

async function doluTelefon() {
  await addClass('Pazar', 'Fizik', '09:00', '10:00', { remindMinutes: 60 });
  const guz = app().courses[0];
  await app().updateCourse(guz.id, { credits: 5, letter: 'FF', absenceLimit: 4 });
  await app().addAbsence(guz.id, '2026-09-28');
  await app().addAbsence(guz.id, null);
  await app().saveFinalPlan({ courseId: guz.id, passing: 60, midtermScore: 40, midtermWeight: 30, extras: [{ score: 80, weight: 10 }] });
  await app().addNote({ courseId: guz.id, title: 'Özet', body: 'x', imageUri: '' });
  await app().startTerm({ name: '2026-2027 Bahar', startsOn: '2026-09-28', endsOn: null });
  await addClass('Pazartesi', 'Fizik', '11:00', '12:00', { remindMinutes: 60 });
  await app().updateCourse(app().courses[0].id, { repeatsId: guz.id });
  await app().addHoliday({ name: 'Ara tatil', startsOn: '2026-11-16', endsOn: '2026-11-20' });
  await app().setCalc({ ownScale: { AA: 88, BA: 81, BB: 74, CB: 67, CC: 60, DC: 55, DD: 50, FD: null }, repeats: 'best', prior: { gpa: 2.8, credits: 90 }, target: 3 });
  await app().setLetterScale('own');
  await app().addReminder({ courseId: null, title: 'Burs', kind: 'odev', dueAt: new Date('2026-11-01T10:00:00'), leadHours: 0 });
}

/** Telefondaki kayıtların eski biçimde yazılmış yedeği: ders hatırlatması dakikayla değil saatle. */
function eskiYedek(version) {
  const { slots, ...data } = JSON.parse(exportBackup());
  return { ...data, version, slots: slots.map(({ remindMinutes, ...slot }) => ({ ...slot, remindHours: remindMinutes / 60 })) };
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
  await addClass('Salı', 'Silinecek', '09:00', '10:00', { remindMinutes: 60 });
  await app().importBackup(backup);
  await restart();

  assert.deepEqual(veri(), before);
  assert.deepEqual([...new Set(scheduledBodies(/sonra ders$/))], ['Fizik saat 11:00']);
  assert.equal(deliveredAt('2026-11-01T10:00:00').length, 1);
});

test('sürüm 2 yedeği tatilsiz ve varsayılan hesap ayarlarıyla açılır', async () => {
  await doluTelefon();
  const { holidays, calc, ...eski } = eskiYedek(2);
  await newPhone();
  await app().addHoliday({ name: 'Silinecek', startsOn: '2026-12-01', endsOn: '2026-12-01' });
  await app().importBackup(JSON.stringify(eski));
  assert.equal(app().courses.length, 2);
  assert.deepEqual([app().holidays, app().calc.prior, app().calc.repeats], [[], null, 'last']);
});

for (const version of [2, 3]) {
  test(`sürüm ${version} yedeğindeki hatırlatma saatleri dakikaya çevrilir`, async () => {
    await doluTelefon();
    const eski = eskiYedek(version);
    await newPhone();
    await app().importBackup(JSON.stringify(eski));
    assert.deepEqual(app().slots.map((slot) => [slot.remindMinutes, 'remindHours' in slot]), [[60, false], [60, false]]);
    assert.equal(deliveredAt('2026-10-05T10:00:00')[0].title, '1 saat sonra ders');
  });

  test(`sürüm ${version} yedeğindeki bozuk hatırlatma süresi kabul edilmez`, async () => {
    await doluTelefon();
    const eski = eskiYedek(version);
    eski.slots[0].remindHours = 'bir';
    await assert.rejects(app().importBackup(JSON.stringify(eski)), { message: /slots.*remind/ });
  });
}

for (const [name, spoil, message] of [
  ['olmayan derse bağlı not', (data) => { data.notes[0].courseId = 999; }, /./],
  ['başlığı eksik not', (data) => { delete data.notes[0].title; }, /./],
  ['adsız tatil', (data) => { data.holidays[0].name = null; }, /./],
  ['geçersiz gün', (data) => { data.slots[0].weekday = 9; }, /./],
  ['yazıyla AKTS', (data) => { data.courses[0].credits = 'beş'; }, /courses.*credits/],
  ['bilinmeyen harf notu', (data) => { data.courses[0].letter = 'ZZ'; }, /courses.*letter/],
  ['bozuk hatırlatma süresi', (data) => { data.slots[0].remindMinutes = 'bir'; }, /slots.*remindMinutes/],
  ['yazıyla vize notu', (data) => { data.finalPlans[0].midtermScore = 'elli'; }, /finalPlans.*midtermScore/],
  ['boş ara sınav', (data) => { data.finalPlans[0].extras = [null]; }, /finalPlans.*extras/],
  ['yazıyla ara sınav notu', (data) => { data.finalPlans[0].extras[0].score = 'elli'; }, /finalPlans.*extras/],
  ['bozuk tatil günü', (data) => { data.holidays[0].startsOn = '16.11.2026'; }, /holidays.*startsOn/],
  ['bozuk dönem tarihi', (data) => { data.terms[0].endsOn = 'haziran'; }, /terms.*endsOn/],
  ['olmayan etkin dönem', (data) => { data.activeTermId = 999; }, /./],
  ['eski sürüm', (data) => { data.version = 1; }, /^Bu dosya UniMan yedeği değil ya da eski bir deneme sürümünden\.$/],
  ['yeni sürüm', (data) => { data.version = 5; }, /^Bu yedek UniMan'ın daha yeni bir sürümünden\. Önce uygulamayı güncelle\.$/],
]) {
  test(`${name} içeren yedek telefondaki veriyi değiştirmez`, async () => {
    await doluTelefon();
    const backup = JSON.parse(exportBackup());
    spoil(backup);
    await newPhone();
    await addClass('Salı', 'Bugünkü', '09:00', '10:00', { remindMinutes: 60 });
    const before = veri();

    await assert.rejects(app().importBackup(JSON.stringify(backup)), { message });

    assert.deepEqual(veri(), before);
    await restart();
    assert.deepEqual(veri(), before);
    assert.deepEqual([...new Set(scheduledBodies(/sonra ders$/))], ['Bugünkü saat 09:00']);
  });
}
