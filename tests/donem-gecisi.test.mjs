import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { addClass, app, newPhone, openCourse, restart, setNow } from './helpers/app.mjs';
import { rawExec } from './helpers/expo-sqlite.mjs';

const donem = (name) => ({ name, startsOn: null, endsOn: null });
const etkin = () => app().terms.find((term) => term.id === app().activeTermId).name;
const dersler = () => app().courses.map((course) => [app().terms.find((term) => term.id === course.termId).name, course.name]);

beforeEach(async () => {
  setNow('2026-10-01T10:00:00');
  await newPhone();
});

test('ilk açılışta içinde bulunulan dönem hazır gelir', async () => {
  assert.deepEqual(app().terms.map((term) => [term.name, term.position]), [['2026-2027 Güz', 20261]]);
  await restart();
  assert.equal(app().terms.length, 1);
});

test('aynı ad aynı derse gider, iki kez basmak ikinci ders açmaz', async () => {
  await Promise.all([addClass('Pazartesi', 'Fizik', '09:00', '10:00'), addClass('Salı', ' FİZİK ', '09:00', '10:00')]);
  assert.deepEqual(app().courses.map((course) => course.name), ['Fizik']);
  assert.deepEqual(app().slots.map((slot) => slot.courseId), [app().courses[0].id, app().courses[0].id]);
});

test('büyük I ile yazılan ad ikinci ders açmaz', async () => {
  for (const [first, second] of [['Linux', 'LINUX'], ['Kimya', 'KIMYA'], ['Isı Transferi', 'ISI TRANSFERİ']]) {
    assert.equal((await openCourse(second)).id, (await openCourse(first)).id, second);
  }
});

test('yeni dönem başlayınca eskisi arşivde durur, aynı adlı dersler karışmaz', async () => {
  const guzFizik = await openCourse('Fizik');
  await app().updateCourse(guzFizik.id, { letter: 'FF', credits: 5 });
  assert.equal(await app().startTerm(donem('2026-2027 Bahar')), 'ok');
  const baharFizik = await openCourse('Fizik');
  await restart();

  assert.equal(etkin(), '2026-2027 Bahar');
  assert.notEqual(guzFizik.id, baharFizik.id);
  assert.deepEqual(dersler(), [['2026-2027 Bahar', 'Fizik'], ['2026-2027 Güz', 'Fizik']]);
  assert.equal(app().courses.find((course) => course.id === guzFizik.id).letter, 'FF');

  await app().activateTerm(guzFizik.termId);
  assert.equal(etkin(), '2026-2027 Güz');
  assert.equal(app().courses.length, 2);
});

test('dönemde aynı ad ikinci kez kullanılamaz', async () => {
  await openCourse('Fizik');
  const kimya = await openCourse('Kimya');
  assert.equal(await app().updateCourse(kimya.id, { name: 'fizik' }), 'duplicate');
  assert.equal(await app().updateCourse(kimya.id, { name: 'KİMYA' }), 'ok');
  assert.equal(await app().addCourse(app().activeTermId, 'Fizik'), 'duplicate');
  assert.equal(await app().startTerm(donem('2026-2027 güz')), 'duplicate');
  assert.deepEqual(app().courses.map((course) => course.name), ['KİMYA', 'Fizik']);
  assert.equal(app().terms.length, 1);
});

test('yılı yazmayan geçmiş dönem en eskiye konur, etkin dönemi değiştirmez', async () => {
  assert.equal(await app().addPastTerm(donem('2025-2026 Bahar')), 'ok');
  assert.equal(await app().addPastTerm(donem('Hazırlık')), 'ok');
  assert.deepEqual(app().terms.map((term) => term.name), ['2026-2027 Güz', '2025-2026 Bahar', 'Hazırlık']);
  assert.equal(etkin(), '2026-2027 Güz');
});

test('yılı yazmayan ikinci geçmiş dönem eklenmez, sırası bilinemez', async () => {
  assert.equal(await app().addPastTerm(donem('1. sınıf güz')), 'ok');
  assert.equal(await app().addPastTerm(donem('2. sınıf güz')), 'yearless');
  assert.equal(await app().addPastTerm(donem('2025-2026 Güz')), 'ok');
  assert.deepEqual(app().terms.map((term) => term.name), ['2026-2027 Güz', '2025-2026 Güz', '1. sınıf güz']);
});

test('etkin dönem silinmez, arşivdeki dersleriyle silinir', async () => {
  const guz = app().activeTermId;
  await openCourse('Fizik');
  await app().startTerm(donem('2026-2027 Bahar'));
  await app().removeTerm(app().activeTermId);
  assert.equal(app().terms.length, 2);
  await app().removeTerm(guz);
  assert.deepEqual([app().terms.length, app().courses.length], [1, 0]);
});

test('etkin dönem ayarı bozuksa en yeni dönemle açılır', async () => {
  await app().addPastTerm(donem('2025-2026 Güz'));
  for (const sql of ["UPDATE settings SET value = '999' WHERE key = 'active_term_id'", "DELETE FROM settings WHERE key = 'active_term_id'"]) {
    rawExec(sql);
    await restart();
    assert.equal(etkin(), '2026-2027 Güz');
  }
});
