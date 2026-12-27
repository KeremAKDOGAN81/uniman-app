import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { addClass, app, exportBackup, newPhone, restart, setNow } from './helpers/app.mjs';
import { scheduled } from './helpers/expo-notifications.mjs';

const names = () => ({
  courses: app().courses.map((item) => item.name),
  notes: app().notes.map((item) => item.title),
  schedule: app().schedule.map((item) => item.title),
});

beforeEach(async () => {
  setNow('2026-10-01T10:00:00');
  await newPhone();
});

test('içinde eksik kayıt olan yedek hiçbir veriyi değiştirmez', async () => {
  await app().addCourse({ name: 'Yedekteki ders', ects: 5, letter: 'AA' });
  const backup = JSON.parse(exportBackup());
  backup.notes = [{ id: 1, title: 'İçeriği eksik not' }];

  await newPhone();
  await app().addCourse({ name: 'Bugünkü ders', ects: 5, letter: 'BB' });
  await app().addNote({ title: 'Bugünkü not', body: 'x', courseName: 'Bugünkü ders' });
  await addClass('Pazartesi', 'Bugünkü ders', '09:00', '10:00', { remindHours: 1 });
  const before = { courses: ['Bugünkü ders'], notes: ['Bugünkü not'], schedule: ['Bugünkü ders'] };

  await assert.rejects(app().importBackup(JSON.stringify(backup)));

  assert.deepEqual(names(), before);
  await restart();
  assert.deepEqual(names(), before);
  assert.ok(scheduled.has(app().schedule[0].notificationId), 'ders hatırlatması kurulu kalmalı');
});

test('geri yüklenen notlar kendi tarihini ve sırasını korur', async () => {
  for (const [day, title] of [['01', 'Birinci'], ['02', 'İkinci'], ['03', 'Üçüncü']]) {
    setNow(`2026-10-${day}T10:00:00`);
    await app().addNote({ title, body: '', courseName: 'Fizik' });
    await app().addCourse({ name: title, ects: 5, letter: 'AA' });
  }
  await app().toggleNotePinned(app().notes.find((note) => note.title === 'Birinci').id);
  const backup = exportBackup();

  setNow('2026-12-27T10:00:00');
  await newPhone();
  await app().importBackup(backup);

  assert.deepEqual(app().notes.map((note) => note.title), ['Birinci', 'Üçüncü', 'İkinci']);
  assert.deepEqual(app().courses.map((course) => course.name), ['Üçüncü', 'İkinci', 'Birinci']);
  assert.equal(app().notes[1].createdAt, new Date('2026-10-03T10:00:00').toISOString());
  await app().toggleNotePinned(app().notes[0].id);
  assert.deepEqual(app().notes.map((note) => note.title), ['Üçüncü', 'İkinci', 'Birinci']);
});

test('geri yüklenen ders ve sınav hatırlatmaları yeniden kurulur, eskileri kaldırılır', async () => {
  await addClass('Pazartesi', 'Fizik', '09:00', '10:00', { remindHours: 1 });
  await app().addReminder({ title: 'Vize', kind: 'sinav', dueAt: new Date('2026-11-01T10:00:00') });
  const backup = exportBackup();

  await newPhone();
  await addClass('Salı', 'Silinecek', '09:00', '10:00', { remindHours: 1 });
  await app().importBackup(backup);
  await restart();

  assert.ok(scheduled.has(app().schedule[0].notificationId));
  assert.ok(scheduled.has(app().reminders[0].notificationId));
  assert.ok(![...scheduled.values()].some(({ content }) => content.body.includes('Silinecek')));
});
