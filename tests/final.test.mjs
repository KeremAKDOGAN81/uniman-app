import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calculateRequiredFinal, readFinalRows } from '@/lib/finalGrade';
import { parseScore } from '@/lib/parseNumber';

test('gereken final tam sayıya denk gelince fazladan 1 puan istenmez', () => {
  const fazla = [];
  for (const passing of [50, 60]) {
    for (let midtermWeight = 10; midtermWeight <= 60; midtermWeight += 5) {
      for (let midtermScore = 0; midtermScore <= 100; midtermScore++) {
        const { requiredFinal } = calculateRequiredFinal({ passing, midtermScore, midtermWeight, extras: [] });
        // Aynı hesap, küsurat oluşmadan tam sayılarla.
        const exact = Math.ceil((passing * 100 - midtermScore * midtermWeight) / (100 - midtermWeight));
        if (requiredFinal !== exact) fazla.push({ passing, midtermWeight, midtermScore, requiredFinal, exact });
      }
    }
  }
  assert.deepEqual(fazla, []);
});

test('vizesi olmayan ders, yüzdesi 0 yazılınca hesaplanır', () => {
  const rows = readFinalRows([{ score: '', weight: '0' }, { score: '80', weight: '40' }]);
  assert.deepEqual(rows, [{ score: 0, weight: 0 }, { score: 80, weight: 40 }]);
  const [midterm, ...extras] = rows;
  const result = calculateRequiredFinal({ passing: 60, midtermScore: midterm.score, midtermWeight: midterm.weight, extras });
  assert.equal(result.requiredFinal, 47);
});

test('final formunda eksik satır varken hesap yapılmaz', () => {
  assert.equal(readFinalRows([{ score: '', weight: '40' }]), null);
  assert.equal(readFinalRows([{ score: '70', weight: '' }]), null);
  assert.equal(readFinalRows([{ score: '70', weight: '40' }, { score: '', weight: '0' }]), null);
});

test('100 üstü ve boş not kabul edilmez, virgüllü not okunur', () => {
  assert.equal(parseScore('110'), null);
  assert.equal(parseScore('-5'), null);
  assert.equal(parseScore(''), null);
  assert.equal(parseScore('72,5'), 72.5);
});
