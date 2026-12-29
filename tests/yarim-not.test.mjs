import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { app, exportBackup, newPhone, restart } from './helpers/app.mjs';
import { File, moveContainer, Paths, setAge } from './helpers/expo-file-system.mjs';

const YENI = { itemId: null, courseId: null, courseName: 'Fizik', title: 'Optik', body: 'Kırılma', imageUri: '' };

beforeEach(newPhone);

test('uygulama kapanınca yarım kalan not durur, kaydedilince silinir', async () => {
  await app().keepUnsavedNote(YENI);
  await restart();
  assert.deepEqual(app().unsavedNote, YENI);
  await app().keepUnsavedNote(null);
  await restart();
  assert.equal(app().unsavedNote, null);
});

test('yarım notun seçilmiş fotoğrafı da durur, silinmişse not fotoğrafsız açılır', async () => {
  const foto = new File(Paths.cache, 'secilen.jpg');
  foto.writeSync('tahta');
  setAge(foto.uri, 48);
  await app().keepUnsavedNote({ ...YENI, imageUri: foto.uri });
  await restart();
  assert.equal(app().unsavedNote.imageUri, foto.uri);
  foto.delete();
  await restart();
  assert.deepEqual(app().unsavedNote, YENI);
});

test('düzenlenen notun fotoğrafı uygulama güncellenince de yerindedir', async () => {
  const foto = new File(Paths.cache, 'tahta.jpg');
  foto.writeSync('tahta');
  await app().addNote({ title: 'Tahta', body: '', courseId: null, imageUri: foto.uri });
  const [not] = app().notes;
  await app().keepUnsavedNote({ ...YENI, itemId: not.id, imageUri: not.imageUri });
  moveContainer();
  await restart();
  assert.equal(app().unsavedNote.imageUri, app().notes[0].imageUri);
  assert.equal(new File(app().unsavedNote.imageUri).exists, true);
});

test('notu silinen ya da yedekle değişen yarım düzenleme kalmaz', async () => {
  await app().addNote({ title: 'Tahta', body: '', courseId: null, imageUri: '' });
  const [not] = app().notes;
  const yedek = exportBackup();
  await app().keepUnsavedNote({ ...YENI, itemId: not.id });
  await app().removeNote(not.id);
  await restart();
  assert.equal(app().unsavedNote, null);
  await app().keepUnsavedNote(YENI);
  await app().importBackup(yedek);
  assert.equal(app().unsavedNote, null);
});

test('dersi silinen yarım not derssiz açılır', async () => {
  const ders = await app().ensureCourse('Fizik');
  await app().keepUnsavedNote({ ...YENI, courseId: ders.id });
  await app().removeCourse(ders.id);
  await restart();
  assert.deepEqual(app().unsavedNote, { ...YENI, courseName: '' });
});
