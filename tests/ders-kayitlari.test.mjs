import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { addClass, app, newPhone, restart, setNow } from './helpers/app.mjs';
import { File, Paths } from './helpers/expo-file-system.mjs';
import { deliveredAt, scheduledBodies, setPermission, timesAsked } from './helpers/expo-notifications.mjs';
import { rawExec } from './helpers/expo-sqlite.mjs';

const BAHAR = { name: '2026-2027 Bahar', startsOn: null, endsOn: null };
const dersler = () => [...new Set(scheduledBodies(/sonra ders$/))];
let fizik;

// 20 Ocak 2027 Çarşamba
beforeEach(async () => {
  setNow('2027-01-20T10:00:00');
  await newPhone();
  await addClass('Pazartesi', 'Fizik', '09:00', '10:00', { remindHours: 1 });
  fizik = app().courses[0];
  await app().addReminder({ courseId: fizik.id, title: 'Fizik bütünleme', kind: 'sinav', dueAt: new Date('2027-02-03T10:00:00'), leadHours: 24 });
});

test('bahar başlayınca güzün dersleri susar, bütünleme hatırlatması kalır', async () => {
  await app().startTerm(BAHAR);
  assert.deepEqual(dersler(), []);
  assert.equal(deliveredAt('2027-02-02T10:00:00')[0].title, 'Sınav yarın');
  assert.equal(deliveredAt('2027-02-03T10:00:00').length, 1);
  assert.equal(deliveredAt('2027-01-25T07:30:00')[0].title, 'Bugün ders yok');

  await app().activateTerm(fizik.termId);
  assert.deepEqual(dersler(), ['Fizik saat 09:00']);
  assert.match(deliveredAt('2027-01-25T07:30:00')[0].body, /İlk ders: Fizik/);
});

test('bildirimler kurulmadan kapanan dönem geçişi açılışta tamamlanır', async () => {
  await app().addPastTerm({ name: '2025-2026 Güz', startsOn: null, endsOn: null });
  const other = app().terms.find((term) => term.id !== fizik.termId).id;
  for (const [termId, expected] of [[other, []], [fizik.termId, ['Fizik saat 09:00']]]) {
    rawExec(`UPDATE settings SET value = '${termId}' WHERE key = 'active_term_id'`);
    await restart();
    assert.deepEqual(dersler(), expected);
  }
});

test('arşivdeki derse eklenen saat bildirim kurmaz, uyarı da çıkarmaz', async () => {
  await app().startTerm(BAHAR);
  const result = await app().addScheduleItems([
    { courseId: fizik.id, weekday: 'Salı', startTime: '09:00', endTime: '10:00', room: '', remindHours: 1 },
  ]);
  assert.deepEqual(result, { notifications: 'ok' });
  assert.deepEqual(dersler(), []);
});

test('derse birkaç gün birden eklenir, biri yazılamazsa hiçbiri kalmaz', async () => {
  const saat = (weekday) => ({ courseId: fizik.id, weekday, startTime: '08:00', endTime: '17:00', room: '', remindHours: 1 });
  assert.deepEqual(await app().addScheduleItems([saat('Salı'), saat('Çarşamba')]), { notifications: 'ok' });
  // Program saat sırasıyla gelir; Fizik'in pazartesi dersi 09:00'da.
  const gunler = () => app().slots.map((slot) => slot.weekday);
  assert.deepEqual(gunler(), ['Salı', 'Çarşamba', 'Pazartesi']);
  await assert.rejects(app().addScheduleItems([saat('Perşembe'), { ...saat('Cuma'), courseId: 999 }]));
  await restart();
  assert.deepEqual(gunler(), ['Salı', 'Çarşamba', 'Pazartesi']);
});

test('birkaç gün birden eklenince bildirim izni bir kez istenir, kapalıysa söylenir', async () => {
  setPermission('denied');
  const saat = (weekday, remindHours) => ({ courseId: fizik.id, weekday, startTime: '08:00', endTime: '17:00', room: '', remindHours });
  assert.deepEqual(await app().addScheduleItems([saat('Salı', 1), saat('Çarşamba', 1)]), { notifications: 'off' });
  assert.equal(timesAsked(), 1);
  assert.deepEqual(await app().addScheduleItems([saat('Perşembe', 0)]), { notifications: 'ok' });
});

test('bildirim izni kapalıyken de dönem değişir', async () => {
  setPermission('denied');
  await app().startTerm(BAHAR);
  await app().activateTerm(fizik.termId);
  await restart();
  assert.equal(app().activeTermId, fizik.termId);
  assert.equal(app().slots[0].remindHours, 1);
});

test('ders adı değişince kurulu bildirim yeni adla gelir', async () => {
  await app().updateCourse(fizik.id, { name: 'Fizik I' });
  assert.deepEqual(dersler(), ['Fizik I saat 09:00']);
});

test('hak dolsa da devamsızlık yazılır, aynı gün iki kez yazılmaz', async () => {
  await app().updateCourse(fizik.id, { absenceLimit: 1 });
  assert.equal(await app().addAbsence(fizik.id, '2027-01-18'), 'ok');
  assert.equal(await app().addAbsence(fizik.id, '2027-01-18'), 'duplicate');
  assert.equal(await app().addAbsence(fizik.id, null), 'ok');
  assert.equal(await app().addAbsence(fizik.id, null), 'ok');
  assert.deepEqual(app().absences.map((item) => item.missedOn), ['2027-01-18', null, null]);
});

test('bir dersin tek final hesabı olur', async () => {
  const plan = { courseId: fizik.id, passing: 60, midtermScore: 40, midtermWeight: 40, extras: [] };
  await app().saveFinalPlan(plan);
  await app().saveFinalPlan({ ...plan, midtermScore: 70 });
  assert.deepEqual(app().finalPlans.map((item) => item.midtermScore), [70]);
});

for (const [name, remove] of [
  ['ders', () => app().removeCourse(fizik.id)],
  ['arşivdeki dönem', async () => {
    await app().startTerm(BAHAR);
    await app().removeTerm(fizik.termId);
  }],
]) {
  test(`${name} silinince bildirimi ve not fotoğrafı geride kalmaz`, async () => {
    const photo = new File(Paths.cache, 'tahta.jpg');
    photo.writeSync('tahta');
    await app().addNote({ courseId: fizik.id, title: 'Tahta', body: '', imageUri: photo.uri });
    const { imageUri } = app().notes[0];
    await remove();
    assert.deepEqual([app().slots, app().reminders, app().notes], [[], [], []]);
    assert.deepEqual(dersler(), []);
    assert.deepEqual(deliveredAt('2027-02-03T10:00:00'), []);
    assert.equal(new File(imageUri).exists, false);
  });
}
