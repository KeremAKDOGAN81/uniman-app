import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { deleteRow, getSetting, initDb, insertRow, readData, updateRow } from '@/lib/database';
import { rawExec, resetDatabase } from './helpers/expo-sqlite.mjs';

beforeEach(resetDatabase);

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

test('yazılan kayıt aynen okunur', async () => {
  await initDb();
  const termId = await insertRow('terms', { name: '2026-2027 Güz', position: 20261, startsOn: null, endsOn: null });
  const course = { termId, name: 'Fizik', credits: 5, letter: null, score100: null, absenceLimit: 4, repeatsId: null };
  const courseId = await insertRow('courses', course);
  const slot = { courseId, weekday: 'Pazar', startTime: '09:00', endTime: '10:00', room: 'B-1', remindHours: 2, notificationId: null };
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
