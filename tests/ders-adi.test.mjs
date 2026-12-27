import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { buildCourseCatalog, countCourseRecords } from '@/lib/courseCatalog';
import { addClass, app, newPhone, restart } from './helpers/app.mjs';
import { scheduled } from './helpers/expo-notifications.mjs';

beforeEach(async () => {
  await newPhone();
  await addClass('Pazartesi', 'Fizik', '09:00', '10:00', { remindHours: 1 });
  await addClass('Salı', 'FİZİK', '09:00', '10:00');
  await addClass('Cuma', 'Fizik Lab', '09:00', '10:00');
  await app().addCourse({ name: 'Fizik', ects: 5, letter: 'AA' });
  await app().addAttendance({ name: 'Fizik', limit: 4 });
  await app().addNote({ title: 'Özet', body: '', courseName: 'Fizik' });
  await app().addExamTarget({ name: 'Fizik', yearPoints: 20, requiredFinal: 67 });
  await app().addReminder({
    title: 'Vize', kind: 'sinav', dueAt: new Date(Date.now() + 86_400_000), courseName: 'Fizik',
  });
});

test('ders adı her yerde değişince ders ikiye bölünmez', async () => {
  await app().renameCourseEverywhere('Fizik', 'Fizik I');
  for (const reopen of [false, true]) {
    if (reopen) await restart();
    const catalog = buildCourseCatalog(app());
    assert.deepEqual(catalog.map((entry) => entry.name), ['Fizik I', 'Fizik Lab']);
    const { scheduleCount, hasGrade, hasAttendance, hasExamTarget, noteCount, upcomingExams } = catalog[0];
    assert.deepEqual(
      { scheduleCount, hasGrade, hasAttendance, hasExamTarget, noteCount, upcomingExams },
      { scheduleCount: 2, hasGrade: true, hasAttendance: true, hasExamTarget: true, noteCount: 1, upcomingExams: 1 }
    );
  }
});

test('kurulu ders hatırlatması yeni adla gelir', async () => {
  await app().renameCourseEverywhere('Fizik', 'Fizik I');
  const bodies = [...scheduled.values()].filter(({ trigger }) => trigger.type === 'weekly').map(({ content }) => content.body);
  assert.deepEqual(bodies, ['Fizik I saat 09:00']);
  assert.ok(scheduled.has(app().schedule.find((item) => item.weekday === 'Pazartesi').notificationId));
});

test('aynı adı taşıyan kayıtlar sayılır', () => {
  assert.equal(countCourseRecords('fizik', app()), 7);
  assert.equal(countCourseRecords('Fizik Lab', app()), 1);
  assert.equal(countCourseRecords('Kimya', app()), 0);
});

test('dersi yazılmayan sınav, sahte bir ders olarak listelenmez', async () => {
  const dueAt = new Date(Date.now() + 86_400_000);
  await app().addReminder({ title: 'Kimya vizesi', kind: 'sinav', dueAt, courseName: '' });
  // Eski sürüm, dersi boş bırakılınca başlığı ders adı olarak yazıyordu.
  await app().addReminder({ title: 'Staj sunumu', kind: 'sinav', dueAt, courseName: 'Staj sunumu' });
  assert.deepEqual(buildCourseCatalog(app()).map((entry) => entry.name), ['Fizik', 'Fizik Lab']);
});
