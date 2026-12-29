import './helpers/app.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DEFAULT_CALC, readCalc } from '@/lib/calcSettings';
import {
  computeGpa100,
  letterFromScore,
  LETTER_SCALE_PRESETS,
  matchingScale,
  readScale,
  scaleHint,
  scaleLimits,
  scaleName,
  scoreEstimate,
} from '@/lib/gpa';

const kendi = { AA: 88, BA: 81, BB: 74, CB: 67, CC: 60, DC: 55, DD: 50, FD: null };

test('hazır seçenekler kendi sınırlarıyla çalışır', () => {
  assert.equal(letterFromScore(90, scaleLimits('yok', null)), 'AA');
  assert.equal(letterFromScore(89.9, scaleLimits('yok', null)), 'BA');
  assert.equal(letterFromScore(90, scaleLimits('strict', null)), 'BA');
  assert.equal(letterFromScore(87, scaleLimits('lenient', null)), 'AA');
  assert.equal(letterFromScore(0, scaleLimits('yok', null)), 'FF');
  assert.deepEqual(LETTER_SCALE_PRESETS.map((preset) => preset.id), ['yok', 'strict', 'lenient']);
});

test('100’lük notu yazılmayan ders harfinin aralığının ortasıyla sayılır', () => {
  const harfler = ['AA', 'BA', 'BB', 'CB', 'CC', 'DC', 'DD', 'FD', 'FF'];
  const tipik = scaleLimits('yok', null);
  assert.deepEqual(harfler.map((letter) => scoreEstimate(letter, tipik)), [95, 87, 82, 77, 72, 67, 62, 55, 25]);
  // Kendi okulunda CC 60–66, FF 0–49; FD yok, elle seçildiyse tipik sınırla sayılır.
  assert.deepEqual(['AA', 'CC', 'FF', 'FD'].map((letter) => scoreEstimate(letter, kendi)), [94, 63, 25, 55]);
  const dersler = [{ credits: 5, letter: 'CC', score100: null }, { credits: 5, letter: 'AA', score100: 91 }];
  assert.equal(computeGpa100(dersler, kendi), 77);
});

test('kendi okulunun sınırları kullanılır, okulda olmayan harf atlanır', () => {
  const limits = scaleLimits('own', kendi);
  assert.equal(letterFromScore(88, limits), 'AA');
  assert.equal(letterFromScore(87.5, limits), 'BA');
  assert.equal(letterFromScore(50, limits), 'DD');
  assert.equal(letterFromScore(49, limits), 'FF');
});

test('kendi sınırları girilmemişse hazır seçeneğe dönülür', () => {
  assert.deepEqual(scaleLimits('own', null), scaleLimits('yok', null));
});

test('sınırlar tek satırda özetlenir, olmayan harf yazılmaz', () => {
  assert.equal(scaleHint(scaleLimits('yok', null)), 'AA en az 90, CC en az 70, DD en az 60');
  assert.equal(scaleHint({ ...kendi, AA: 90, CC: null }), 'AA en az 90, DD en az 50');
});

test('not formu hangi sınırların kullanıldığını adıyla söyler', () => {
  assert.equal(scaleName('strict', kendi), 'Sıkı');
  assert.equal(scaleName('own', kendi), 'okulunun');
  assert.equal(scaleName('own', null), 'YÖK tipik');
});

test('yazılan sınırlar bir seçenekle aynıysa o bulunur, hazır olan önce gelir', () => {
  const esnek = { ...scaleLimits('lenient', null) };
  assert.equal(matchingScale(esnek, null), 'lenient');
  assert.equal(matchingScale(esnek, esnek), 'lenient');
  assert.equal(matchingScale({ ...kendi }, kendi), 'own');
  assert.equal(matchingScale({ ...kendi, AA: 89 }, kendi), null);
});

test('formdaki sınırlar okunur, boş alan o harfin olmadığını söyler', () => {
  assert.deepEqual(readScale(['88', '81', '74', '67', '60', '55', '50', '']), { limits: kendi });
  assert.deepEqual(readScale(['89,5', '', '', '', '', '', '50', '']), {
    limits: { AA: 89.5, BA: null, BB: null, CB: null, CC: null, DC: null, DD: 50, FD: null },
  });
});

test('hatalı sınır hangi harfte olduğuyla geri çevrilir', () => {
  assert.deepEqual(readScale(['', '81', '', '', '', '', '', '']), { error: 'AA için en düşük puanı yaz.' });
  assert.deepEqual(readScale(['90', '105', '', '', '', '', '', '']), { error: 'BA için 0 ile 100 arasında bir puan yaz.' });
  assert.deepEqual(readScale(['90', '85', '', '85', '', '', '', '']), { error: 'CB sınırı, BA sınırından düşük olmalı.' });
});

test('hesap ayarlarından okunamayan alan varsayılana döner, gerisi kalır', () => {
  assert.deepEqual(readCalc(undefined), DEFAULT_CALC);
  assert.deepEqual(readCalc('bozuk'), DEFAULT_CALC);
  const dolu = { ownScale: kendi, repeats: 'best', prior: { gpa: 2.8, credits: 90 }, target: 3, weeks: 15, attendance: 80 };
  assert.deepEqual(readCalc(dolu), dolu);
  assert.deepEqual(readCalc({ ...dolu, ownScale: { BA: 90 }, prior: { gpa: 9, credits: 1 }, repeats: 'x', target: '3', weeks: 0 }), {
    ...DEFAULT_CALC, attendance: 80,
  });
});

test('okulun sınırları harf adıyla saklanır, eski sıralı liste de okunur', () => {
  assert.equal(
    JSON.stringify(readCalc({ ownScale: kendi }).ownScale),
    '{"AA":88,"BA":81,"BB":74,"CB":67,"CC":60,"DC":55,"DD":50,"FD":null}'
  );
  assert.deepEqual(readCalc({ ownScale: [88, 81, 74, 67, 60, 55, 50, null] }).ownScale, kendi);
  // Yazılmayan harf okulda yok sayılır; AA'sız ya da puanı bozuk sınırlar kullanılmaz.
  assert.deepEqual(readCalc({ ownScale: { AA: 90, DD: 50 } }).ownScale, {
    AA: 90, BA: null, BB: null, CB: null, CC: null, DC: null, DD: 50, FD: null,
  });
  assert.equal(readCalc({ ownScale: { ...kendi, CC: '60' } }).ownScale, null);
  assert.equal(readCalc({ ownScale: { ...kendi, CC: 160 } }).ownScale, null);
  assert.equal(readCalc({ ownScale: [90] }).ownScale, null);
});
