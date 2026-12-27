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

test('formdaki değişiklik bilinir, yeni açılan form temiz başlar', () => {
  const turns = createSheetTurns();
  turns.open();
  assert.equal(turns.isEdited(), false);
  turns.markEdited();
  assert.equal(turns.isEdited(), true);
  const turn = turns.open();
  assert.equal(turns.isEdited(), false);
  // Kaydedilen form kapanırken bir daha dokunmak soru çıkarmaz.
  turns.markEdited();
  turns.close(turn);
  assert.equal(turns.isEdited(), false);
});

test('kayıt sürerken sayfadan çıkılmaz, hata verse de kilitli kalmaz', async () => {
  const turns = createSheetTurns();
  turns.open();
  let finish;
  const saving = turns.whileSaving(() => new Promise((resolve) => (finish = resolve)));
  assert.equal(turns.isSaving(), true);
  finish('tamam');
  assert.equal(await saving, 'tamam');
  assert.equal(turns.isSaving(), false);
  await assert.rejects(turns.whileSaving(() => Promise.reject(new Error('olmadı'))));
  assert.equal(turns.isSaving(), false);
});
