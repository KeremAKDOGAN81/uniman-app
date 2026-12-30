import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { answer, useAsk } from '@/lib/ask';
import { offerNewLetters } from '@/lib/newLetters';
import { app, newPhone, openCourse, restart } from './helpers/app.mjs';

const SAU = { AA: 90, BA: 85, BB: 80, CB: 75, CC: 65, DC: 58, DD: 50, FD: 40 };
const soru = () => useAsk.getState().queue[0];
const sec = async (text) => {
  answer(soru().id, soru().answers.find((item) => item.text === text));
  // Kayıt sıraya girer; ardından gelen boş iş onun bitmesini bekler.
  await app().setCalc({});
};
const harfler = () => Object.fromEntries(app().courses.map((course) => [course.name, course.letter]));

async function not(name, letter, score100) {
  const course = await openCourse(name);
  await app().updateCourse(course.id, { credits: 5, letter, score100 });
  return course;
}

beforeEach(async () => {
  await newPhone();
  useAsk.setState({ queue: [] });
  await not('Fizik', 'DC', 66);
  await not('Kimya', 'FF', 45);
  await not('Tarih', 'AA', 95);
  await not('Türkçe', 'CB', null);
  await app().setCalc({ ownScale: SAU });
  await app().setLetterScale('own');
});

test('sınırlar değişince 100’lük notu yazılmış derslerin harfi sorulur, onaylanınca değişir', async () => {
  offerNewLetters();
  assert.equal(soru().title, '2 dersin harfi yeni sınırlara göre değişsin mi?');
  assert.equal(soru().message, 'Fizik DC yerine CC, Kimya FF yerine FD olur.');
  await sec('Değiştir');
  const beklenen = { Fizik: 'CC', Kimya: 'FD', Tarih: 'AA', Türkçe: 'CB' };
  assert.deepEqual(harfler(), beklenen);
  await restart();
  assert.deepEqual(harfler(), beklenen);
  assert.equal(app().courses.find((course) => course.name === 'Fizik').score100, 66);
  // Değişecek harf kalmadıysa soru çıkmaz.
  offerNewLetters();
  assert.equal(soru(), undefined);
});

test('istenmezse harfler olduğu gibi kalır', async () => {
  offerNewLetters();
  await sec('Kalsın');
  assert.deepEqual(harfler(), { Fizik: 'DC', Kimya: 'FF', Tarih: 'AA', Türkçe: 'CB' });
});

test('açık formdaki ders sorulmaz, onun harfi formda değişir', () => {
  offerNewLetters(app().courses.find((course) => course.name === 'Kimya').id);
  assert.equal(soru().title, '1 dersin harfi yeni sınırlara göre değişsin mi?');
  assert.equal(soru().message, 'Fizik DC yerine CC olur.');
});

test('çok derste ilk dördü yazılır, kalanı sayılır; arşivdeki dönem de sorulur', async () => {
  for (const name of ['A', 'B', 'C']) await not(name, 'DC', 66);
  await app().startTerm({ name: '2030-2031 Güz', startsOn: null, endsOn: null });
  await not('Yeni', 'DC', 66);
  offerNewLetters();
  assert.equal(soru().title, '6 dersin harfi yeni sınırlara göre değişsin mi?');
  assert.match(soru().message, / ve 2 ders daha değişir\.$/);
});
