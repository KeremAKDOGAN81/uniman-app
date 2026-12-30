import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { deleteRow, getSetting, initDb, insertRow, readData, updateRow } from '@/lib/database';
import { setNow } from './helpers/app.mjs';
import { copyNames, fillStorage, openCopies, rawAll, rawAllInCopy, rawExec, resetDatabase, setCopiesBusy } from './helpers/expo-sqlite.mjs';

beforeEach(() => {
  process.env.TZ = 'Europe/Istanbul';
  resetDatabase();
});

/** Sürüm 4 ve öncesinde ders hatırlatması saatle yazılıyordu. */
const HOURS_COLUMN = 'ALTER TABLE class_slots RENAME COLUMN remind_minutes TO remind_hours;';

const dueAts = async () => (await readData()).reminders.map((item) => item.dueAt);

test('eski deneme sürümünün tabloları kalkar, ayarlar kalır', async () => {
  rawExec(`CREATE TABLE courses (id INTEGER PRIMARY KEY, name TEXT, semester TEXT);
           INSERT INTO courses VALUES (1, 'Eski', '2025-2026 Güz');
           CREATE TABLE settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
           INSERT INTO settings VALUES ('theme', 'dark'), ('active_semester', '2025-2026 Güz');`);
  await initDb();
  await initDb();
  assert.deepEqual((await readData()).courses, []);
  assert.equal(await getSetting('theme'), 'dark');
  assert.equal(await getSetting('active_semester'), null);
});

test('sürüm 1 tablolarındaki kayıtlar kalır, bildirim numarası sütunları kalkar', async () => {
  await initDb();
  rawExec(`DROP TABLE holidays;
           ${HOURS_COLUMN}
           ALTER TABLE class_slots ADD COLUMN notification_id TEXT;
           ALTER TABLE tasks ADD COLUMN notification_id TEXT;
           INSERT INTO terms VALUES (1, '2026-2027 Güz', 20261, NULL, NULL);
           INSERT INTO courses (id, term_id, name) VALUES (1, 1, 'Fizik');
           INSERT INTO class_slots VALUES (1, 1, 3, '09:00', '10:00', 'B-1', 2, 'eski-numara');
           INSERT INTO tasks VALUES (1, 1, 'Vize', 'sinav', '2027-01-25T07:00:00.000Z', 24, 0, 'eski-numara');
           PRAGMA user_version = 1;`);
  await initDb();
  const { slots, reminders } = await readData();
  assert.deepEqual(slots, [{ id: 1, courseId: 1, weekday: 'Çarşamba', startTime: '09:00', endTime: '10:00', room: 'B-1', remindMinutes: 120 }]);
  assert.deepEqual(reminders, [{ id: 1, courseId: 1, title: 'Vize', kind: 'sinav', dueAt: '2027-01-25T10:00:00', leadHours: 24, done: false }]);
  for (const table of ['class_slots', 'tasks']) {
    assert.ok(!rawAll(`PRAGMA table_info(${table})`).some(({ name }) => name === 'notification_id'), table);
  }
});

test('sürüm 2 tablolarındaki kayıtlar kalır, tatil eklenebilir', async () => {
  await initDb();
  rawExec(`DROP TABLE holidays;
           ${HOURS_COLUMN}
           INSERT INTO terms VALUES (1, '2026-2027 Güz', 20261, '2026-09-21', NULL);
           INSERT INTO courses (id, term_id, name) VALUES (1, 1, 'Fizik');
           INSERT INTO class_slots VALUES (1, 1, 3, '09:00', '10:00', 'B-1', 2);
           INSERT INTO tasks VALUES (1, 1, 'Vize', 'sinav', '2026-07-25T07:00:00.000Z', 24, 0);
           PRAGMA user_version = 2;`);
  await initDb();
  const { terms, slots, holidays } = await readData();
  assert.deepEqual([terms[0].startsOn, slots[0].remindMinutes, holidays], ['2026-09-21', 120, []]);
  const holiday = { name: 'Ara tatil', startsOn: '2026-11-16', endsOn: '2026-11-20' };
  const id = await insertRow('holidays', holiday);
  assert.deepEqual((await readData()).holidays, [{ id, ...holiday }]);
  assert.deepEqual(await dueAts(), ['2026-07-25T10:00:00']);
});

const VERSION_3_ROWS = `
  ${HOURS_COLUMN}
  INSERT INTO tasks VALUES (1, NULL, 'Vize', 'sinav', '2027-01-25T07:00:00.000Z', 24, 0), (2, NULL, 'Ödev', 'odev', '2027-01-26T20:59:00.000Z', 0, 1);
  INSERT INTO notes VALUES (1, NULL, 'Özet', '', '2027-01-25T07:00:00.000Z', 0, '');
  PRAGMA user_version = 3;`;

test('sürüm 3 kayıtlarında sınav ve ödev telefonun saatine çevrilir, not anı kalır', async () => {
  await initDb();
  rawExec(VERSION_3_ROWS);
  await initDb();
  assert.deepEqual(await dueAts(), ['2027-01-25T10:00:00', '2027-01-26T23:59:00']);
  assert.equal((await readData()).notes[0].createdAt, '2027-01-25T07:00:00.000Z');
});

test('çevrilmiş zaman ikinci kez çevrilmez', async () => {
  await initDb();
  rawExec(VERSION_3_ROWS);
  await initDb();
  process.env.TZ = 'Europe/Warsaw';
  await initDb();
  rawExec(`${HOURS_COLUMN} PRAGMA user_version = 3;`);
  await initDb();
  assert.deepEqual(await dueAts(), ['2027-01-25T10:00:00', '2027-01-26T23:59:00']);
});

test('yarıda kesilen geçiş kayıtları eski haliyle bırakır, sonraki açılış tamamlar', async () => {
  await initDb();
  rawExec(`${VERSION_3_ROWS}
    CREATE TRIGGER kesinti BEFORE UPDATE ON tasks WHEN old.id = 2 BEGIN SELECT RAISE(ABORT, 'kesildi'); END;`);
  await assert.rejects(initDb(), /kesildi/);
  assert.deepEqual(await dueAts(), ['2027-01-25T07:00:00.000Z', '2027-01-26T20:59:00.000Z']);
  assert.equal(rawAll('PRAGMA user_version')[0].user_version, 3);
  rawExec('DROP TRIGGER kesinti');
  await initDb();
  assert.deepEqual(await dueAts(), ['2027-01-25T10:00:00', '2027-01-26T23:59:00']);
});

test('sürüm 4 programındaki hatırlatma saatleri dakikaya çevrilir', async () => {
  await initDb();
  rawExec(`${HOURS_COLUMN}
           INSERT INTO terms VALUES (1, '2026-2027 Güz', 20261, NULL, NULL);
           INSERT INTO courses (id, term_id, name) VALUES (1, 1, 'Fizik');
           INSERT INTO class_slots VALUES (1, 1, 1, '09:00', '10:00', '', 0), (2, 1, 2, '09:00', '10:00', '', 1), (3, 1, 3, '09:00', '10:00', '', 3);
           PRAGMA user_version = 4;`);
  await initDb();
  await initDb();
  assert.deepEqual((await readData()).slots.map((slot) => slot.remindMinutes), [0, 60, 180]);
});

const KOPYA = 'uniman-onceki.db';
const kopyadaki = (sql) => rawAllInCopy(KOPYA, sql).map((row) => Object.values(row)[0]);

test('tablolar güncellenmeden önce eski halinin kopyası alınır', async () => {
  await initDb();
  rawExec(VERSION_3_ROWS);
  await initDb();
  assert.deepEqual(copyNames(), [KOPYA]);
  assert.deepEqual(kopyadaki('PRAGMA user_version'), [3]);
  assert.deepEqual(kopyadaki('SELECT due_at FROM tasks'), ['2027-01-25T07:00:00.000Z', '2027-01-26T20:59:00.000Z']);
  assert.equal(openCopies.size, 0);
});

test('sonraki güncellemede yalnız en son kopya kalır', async () => {
  await initDb();
  rawExec(VERSION_3_ROWS);
  await initDb();
  rawExec(`${HOURS_COLUMN} DELETE FROM tasks WHERE id = 1; PRAGMA user_version = 4;`);
  await initDb();
  assert.deepEqual(copyNames(), [KOPYA]);
  assert.deepEqual(kopyadaki('PRAGMA user_version'), [4]);
  assert.deepEqual(kopyadaki('SELECT due_at FROM tasks'), ['2027-01-26T23:59:00']);
});

test('kopya 30 gün sonra açılışta silinir', async () => {
  setNow('2027-02-01T12:00:00');
  await initDb();
  rawExec(VERSION_3_ROWS);
  await initDb();
  setNow('2027-03-03T11:00:00');
  await initDb();
  assert.deepEqual(copyNames(), [KOPYA]);
  setNow('2027-03-03T13:00:00');
  await initDb();
  assert.deepEqual(copyNames(), []);
  assert.deepEqual(await dueAts(), ['2027-01-25T10:00:00', '2027-01-26T23:59:00']);
});

test('silinemeyen kopya sonraki açılışta yeniden denenir', async () => {
  setNow('2027-02-01T12:00:00');
  await initDb();
  rawExec(VERSION_3_ROWS);
  await initDb();
  setNow('2027-03-10T12:00:00');
  setCopiesBusy(true);
  await initDb();
  assert.deepEqual(copyNames(), [KOPYA]);
  setCopiesBusy(false);
  await initDb();
  assert.deepEqual(copyNames(), []);
});

test('kopya silindikten hemen sonra uygulama kapandıysa sonraki açılış işi bitirir', async () => {
  setNow('2027-02-01T12:00:00');
  await initDb();
  rawExec(VERSION_3_ROWS);
  await initDb();
  setNow('2027-03-10T12:00:00');
  rawExec("CREATE TRIGGER kapandi BEFORE DELETE ON settings BEGIN SELECT RAISE(ABORT, 'kapandı'); END;");
  await initDb();
  assert.deepEqual(copyNames(), []);
  assert.notEqual(await getSetting('previous_database_at'), null);
  rawExec('DROP TRIGGER kapandi');
  await initDb();
  assert.equal(await getSetting('previous_database_at'), null);
});

test('yeni kopya alınınca 30 gün baştan sayılır', async () => {
  setNow('2027-02-01T12:00:00');
  await initDb();
  rawExec(VERSION_3_ROWS);
  await initDb();
  setNow('2027-02-25T12:00:00');
  rawExec(`${HOURS_COLUMN} PRAGMA user_version = 4;`);
  await initDb();
  setNow('2027-03-10T12:00:00');
  await initDb();
  assert.deepEqual(copyNames(), [KOPYA]);
});

test('yeni kurulumda ve tablolar değişmeyince kopya alınmaz', async () => {
  await initDb();
  await initDb();
  assert.deepEqual(copyNames(), []);
});

test('yer yokluğundan kopya alınamasa da güncelleme yapılır', async () => {
  await initDb();
  rawExec(VERSION_3_ROWS);
  fillStorage();
  await initDb();
  assert.deepEqual(await dueAts(), ['2027-01-25T10:00:00', '2027-01-26T23:59:00']);
  assert.equal(openCopies.size, 0);
});

test('boş kurulum son sürümle açılır', async () => {
  await initDb();
  assert.equal(rawAll('PRAGMA user_version')[0].user_version, 5);
  assert.deepEqual(await dueAts(), []);
});

test('yazılan kayıt aynen okunur', async () => {
  await initDb();
  const termId = await insertRow('terms', { name: '2026-2027 Güz', position: 20261, startsOn: null, endsOn: null });
  const course = { termId, name: 'Fizik', credits: 5, letter: null, score100: null, absenceLimit: 4, repeatsId: null };
  const courseId = await insertRow('courses', course);
  const slot = { courseId, weekday: 'Pazar', startTime: '09:00', endTime: '10:00', room: 'B-1', remindMinutes: 120 };
  const slotId = await insertRow('slots', slot);
  const plan = { courseId, passing: 60, midtermScore: 70, midtermWeight: 40, extras: [{ score: 80, weight: 10 }] };
  await insertRow('finalPlans', plan);
  await updateRow('courses', courseId, { letter: 'AA' });

  const data = await readData();
  assert.deepEqual(data.courses, [{ id: courseId, ...course, letter: 'AA' }]);
  assert.deepEqual(data.slots, [{ id: slotId, ...slot }]);
  assert.deepEqual(data.finalPlans, [plan]);
});

test('ders silinince ona bağlı her şey silinir', async () => {
  await initDb();
  const termId = await insertRow('terms', { name: 'x', position: 1, startsOn: null, endsOn: null });
  const courseId = await insertRow('courses', { termId, name: 'Fizik', credits: null, letter: null, score100: null, absenceLimit: null, repeatsId: null });
  await insertRow('absences', { courseId, missedOn: null });
  await insertRow('notes', { courseId, title: 'a', body: '', createdAt: 'x', pinned: false, imageUri: '' });
  await insertRow('notes', { courseId: null, title: 'derssiz', body: '', createdAt: 'x', pinned: true, imageUri: '' });
  await deleteRow('courses', courseId);
  const data = await readData();
  assert.deepEqual(data.absences, []);
  assert.deepEqual(data.notes.map((note) => [note.title, note.pinned]), [['derssiz', true]]);
  await assert.rejects(insertRow('absences', { courseId, missedOn: null }), /FOREIGN KEY/);
});
