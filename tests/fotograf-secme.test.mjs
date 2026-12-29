import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { useAsk } from '@/lib/ask';
import { pickNoteImage } from '@/lib/pickNoteImage';
import { setShrinkError } from './helpers/expo-image-manipulator.mjs';
import { setPhoto } from './helpers/expo-image-picker.mjs';

beforeEach(() => {
  useAsk.setState({ queue: [] });
  setShrinkError(null);
});
const sorular = () => useAsk.getState().queue.map(({ title }) => title);

test('galerinin tamamına izin vermeyen de fotoğraf ekler, fotoğraf küçültülür', async () => {
  setPhoto('file:///tahta.heic');
  assert.equal(await pickNoteImage(), 'file:///tahta.heic-2000x2000.jpeg');
  assert.deepEqual(sorular(), []);
});

test('uzun ekran görüntüsü ve saydam olabilen resim küçültülmez', async () => {
  setPhoto('file:///uzun.jpg', { width: 1080, height: 8000, mimeType: 'image/jpeg' });
  assert.equal(await pickNoteImage(), 'file:///uzun.jpg');
  setPhoto('file:///yatik.jpg', { width: 9000, height: 1000, mimeType: 'image/jpeg' });
  assert.equal(await pickNoteImage(), 'file:///yatik.jpg');
  setPhoto('file:///sema.png', { width: 3000, height: 3000, mimeType: 'image/png' });
  assert.equal(await pickNoteImage(), 'file:///sema.png');
});

test('fotoğraf küçültülemezse olduğu gibi eklenir', async () => {
  setShrinkError(new Error('Bellek yetmedi'));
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
