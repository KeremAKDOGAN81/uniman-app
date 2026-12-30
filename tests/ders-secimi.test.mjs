import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { useAsk } from '@/lib/ask';
import { courseToSave, offerRepeat, openedCourse } from '@/lib/courseChoice';
import { app, newPhone, openCourse, restart, setNow } from './helpers/app.mjs';
import { blockWrite } from './helpers/expo-sqlite.mjs';

const yazilan = (name) => courseToSave({ courseId: null, name });
const sorular = () => useAsk.getState().queue.map(({ title }) => title);
const buDonem = () => app().courses.filter((course) => course.termId === app().activeTermId).map((course) => course.name);

beforeEach(async () => {
  setNow('2026-10-01T10:00:00');
  await newPhone();
  useAsk.setState({ queue: [] });
});

test('yazılan ad dersi bulur, yoksa adıyla kalır; boş ad ders değildir', async () => {
  const { id } = await openCourse('Fizik');
  assert.deepEqual([yazilan('fizik'), yazilan(' Kimya '), yazilan('  ')], [id, 'Kimya', null]);
  assert.equal(courseToSave({ courseId: id, name: 'Fizik' }), id);
  assert.deepEqual(buDonem(), ['Fizik']);
});

const saat = { startTime: '09:00', endTime: '10:00', room: '', remindMinutes: 0 };
const plan = { passing: 60, midtermScore: 40, midtermWeight: 40, extras: [] };
const okul = { weeks: 15, attendance: 80 };

/** Formların yazdıkları ve o yazmayı engelleyen koşul. */
const kayitlar = [
  ['ders saati', (course) => app().addScheduleItems(course, [{ ...saat, weekday: 'Salı' }, { ...saat, weekday: 'Cuma' }]), 'INSERT', 'class_slots', 'NEW.weekday = 5'],
  ['hatırlatma', (courseId) => app().addReminder({ courseId, title: 'Vize', kind: 'sinav', dueAt: new Date('2026-11-01T10:00:00'), leadHours: 24 }), 'INSERT', 'tasks'],
  ['not', (courseId) => app().addNote({ courseId, title: 'Özet', body: '', imageUri: '' }), 'INSERT', 'notes'],
  ['final hesabı', (courseId) => app().saveFinalPlan({ courseId, ...plan }), 'INSERT', 'final_plans'],
  ['devamsızlık hakkı', (course) => app().trackCourse(course, 4, okul), 'UPDATE', 'courses'],
  ['devamsızlıkta okulun kuralı', (course) => app().trackCourse(course, 4, okul), 'INSERT', 'settings', "NEW.key = 'calc'"],
];

for (const [ne, yaz, ...engel] of kayitlar) {
  test(`yeni ders ve kaydı birlikte yazılır; ${ne} yazılamazsa ders de açılmaz, ikinci denemede tekrar yine sorulur`, async () => {
    await app().addPastTerm({ name: '2025-2026 Güz', startsOn: null, endsOn: null });
    await app().addCourse(app().terms.find((term) => term.id !== app().activeTermId).id, 'Fizik');
    const kaydet = async () => {
      const course = yazilan('Fizik');
      await yaz(course);
      offerRepeat(openedCourse(course));
    };

    const kaldir = blockWrite(...engel);
    await assert.rejects(kaydet(), /disk is full/);
    assert.deepEqual([sorular(), buDonem()], [['Değişiklik kaydedilemedi'], []]);
    await restart();
    assert.deepEqual([buDonem(), app().calc.weeks], [[], 14]);

    kaldir();
    useAsk.setState({ queue: [] });
    await kaydet();
    assert.deepEqual([sorular(), buDonem()], [['Bu dersi tekrar mı alıyorsun?'], ['Fizik']]);

    // Ders artık var; ikinci kayıt ona yazılır ve soru yeniden çıkmaz.
    await kaydet();
    assert.deepEqual([sorular().length, buDonem()], [1, ['Fizik']]);
  });
}

test('kayıt yeni açılan derse bağlanır', async () => {
  for (const [, yaz] of kayitlar) await yaz('Fizik');
  await restart();
  const [{ id, absenceLimit }] = app().courses;
  const { slots, reminders, notes, finalPlans, calc } = app();
  assert.deepEqual([...slots, ...reminders, ...notes, ...finalPlans].map((item) => item.courseId), [id, id, id, id, id]);
  assert.deepEqual([app().courses.length, absenceLimit, calc.weeks, calc.attendance], [1, 4, 15, 80]);
});
