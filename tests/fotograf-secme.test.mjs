import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { useAsk } from '@/lib/ask';
import { pickNoteImage } from '@/lib/pickNoteImage';
import { setPhoto } from './helpers/expo-image-picker.mjs';

beforeEach(() => useAsk.setState({ queue: [] }));
const sorular = () => useAsk.getState().queue.map(({ title }) => title);

test('galerinin tamamına izin vermeyen de fotoğraf ekler', async () => {
  setPhoto('file:///tahta.jpg');
  assert.equal(await pickNoteImage(), 'file:///tahta.jpg');
  assert.deepEqual(sorular(), []);
});

test('fotoğraf seçmekten vazgeçince uyarı çıkmaz', async () => {
  setPhoto(null);
  assert.equal(await pickNoteImage(), null);
  assert.deepEqual(sorular(), []);
});

test('fotoğraf seçici açılamazsa söylenir', async () => {
  setPhoto(new Error('açılamadı'));
  assert.equal(await pickNoteImage(), null);
  assert.deepEqual(sorular(), ['Fotoğraf açılamadı']);
});
