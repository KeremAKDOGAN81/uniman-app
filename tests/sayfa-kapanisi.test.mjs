import './helpers/app.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createSheetTurns } from '@/lib/sheetTurns';

test('kaydettikten sonraki soru sayfa kapanınca bir kez sorulur', () => {
  const turns = createSheetTurns();
  const asked = [];
  const turn = turns.open();
  assert.equal(turns.close(turn, () => asked.push('soru')), true);
  // Kapanırken boşluğa bir daha dokunmak soruyu silmez.
  turns.close(turn);
  assert.deepEqual(asked, []);
  turns.closed();
  turns.closed();
  assert.deepEqual(asked, ['soru']);
});

test('kayıt bitmeden kapatılan sayfanın sorusu sonraki kayda kalmaz', () => {
  const turns = createSheetTurns();
  const asked = [];
  const turn = turns.open();
  turns.close(turn);
  turns.closed();
  turns.close(turn, () => asked.push('soru'));
  assert.deepEqual(asked, ['soru']);
  turns.close(turns.open());
  turns.closed();
  assert.deepEqual(asked, ['soru']);
});

test('eski kaydın bitmesi yeni açılan formu kapatmaz', () => {
  const turns = createSheetTurns();
  const asked = [];
  const first = turns.open();
  turns.close(first);
  const second = turns.open();
  assert.equal(turns.close(first, () => asked.push('ilk')), false);
  assert.deepEqual(asked, []);
  assert.equal(turns.close(second, () => asked.push('ikinci')), true);
  turns.closed();
  assert.deepEqual(asked, ['ilk', 'ikinci']);
});
