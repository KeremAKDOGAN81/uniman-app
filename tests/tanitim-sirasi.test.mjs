import './helpers/app.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { arriveAt, firstStop, headFor, isLit, isOpen } from '@/lib/introStops';

const durak = [0, 1, 2, 3, 4];
const acik = (at) => durak.filter((i) => isOpen(at, i));
const yanan = (at) => durak.filter((i) => isLit(at, i));

test('tanıtım ilk durağı açık başlar', () => {
  assert.deepEqual(acik(firstStop), [0]);
  assert.deepEqual(yanan(firstStop), [0]);
});

test('sıradaki durak çizgi varınca açılır, yoldayken hiçbiri açık değildir', () => {
  const yolda = headFor(firstStop, 1);
  assert.equal(yolda.stop, 1);
  assert.deepEqual(acik(yolda), []);
  assert.deepEqual(yanan(yolda), [0]);
  const vardi = arriveAt(yolda, 1);
  assert.deepEqual(acik(vardi), [1]);
  assert.deepEqual(yanan(vardi), [0, 1]);
});

test('yoldayken yeniden ilerleyince aradaki durak açılmaz', () => {
  const yolda = headFor(headFor(firstStop, 1), 2);
  assert.deepEqual(yanan(yolda), [0]);
  // İlk durağa varış haberi dokunuştan sonra gelebilir.
  assert.equal(arriveAt(yolda, 1), yolda);
  assert.deepEqual(acik(arriveAt(yolda, 2)), [2]);
});

test('yoldayken çıkılan durağa dönünce o da çizgi varınca açılır', () => {
  const donuyor = headFor(headFor(firstStop, 1), 0);
  assert.deepEqual(acik(donuyor), []);
  assert.deepEqual(acik(arriveAt(donuyor, 0)), [0]);
});

test('geri giderken ilerideki duraklar hemen söner', () => {
  const ucte = arriveAt(headFor(firstStop, 3), 3);
  const donuyor = headFor(ucte, 1);
  assert.deepEqual(acik(donuyor), []);
  assert.deepEqual(yanan(donuyor), [0, 1]);
});

test('açık durağa yeniden dokunmak onu kapatmaz', () => {
  assert.equal(headFor(firstStop, 0), firstStop);
  const yolda = headFor(firstStop, 1);
  assert.equal(headFor(yolda, 1), yolda);
  const vardi = arriveAt(yolda, 1);
  assert.equal(arriveAt(vardi, 1), vardi);
});
