import assert from 'node:assert/strict';
import fs from 'node:fs';
import { beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { attachNoteImages } from '@/lib/noteImages';
import { app, exportBackup, newPhone, restart } from './helpers/app.mjs';
import { clearCache, Directory, File, makeUnreadable, moveContainer, Paths } from './helpers/expo-file-system.mjs';
import { rawExec } from './helpers/expo-sqlite.mjs';

beforeEach(newPhone);

function pickedPhoto(content) {
  const file = new File(Paths.cache, `${content}.jpg`);
  file.write(content);
  return file.uri;
}
const read = (uri) => fs.readFileSync(fileURLToPath(uri), 'utf8');
const exists = (uri) => new File(uri).exists;

test('telefon geçici dosyaları silince not fotoğrafı kaybolmaz', async () => {
  await app().addNote({ title: 'Tahta', body: '', courseId: null, imageUri: pickedPhoto('tahta') });
  clearCache();
  assert.equal(read(app().notes[0].imageUri), 'tahta');
  await restart();
  assert.equal(read(app().notes[0].imageUri), 'tahta');
});

test('uygulama klasörünün yolu değişince fotoğraf yine bulunur', async () => {
  await app().addNote({ title: 'Tahta', body: '', courseId: null, imageUri: pickedPhoto('tahta') });
  moveContainer();
  await restart();
  assert.equal(read(app().notes[0].imageUri), 'tahta');
});

test('eski sürümde geçici klasörde kalan fotoğraf açılışta kurtarılır', async () => {
  rawExec(`INSERT INTO notes (title, body, created_at, image_uri)
           VALUES ('Eski', '', '2026-10-01T10:00:00.000Z', '${pickedPhoto('eski')}')`);
  await restart();
  clearCache();
  await restart();
  assert.equal(read(app().notes[0].imageUri), 'eski');
});

test('yeni telefona yüklenen yedekte fotoğraf da gelir', async () => {
  await app().addNote({ title: 'Tahta', body: '', courseId: null, imageUri: pickedPhoto('tahta') });
  const { notes, missing } = await attachNoteImages(app().notes);
  assert.equal(missing, 0);
  const backup = exportBackup(notes);
  await newPhone();
  await app().importBackup(backup);
  assert.equal(read(app().notes[0].imageUri), 'tahta');
});

test('okunamayan fotoğraf yedeği durdurmaz, sayısı söylenir', async () => {
  for (const title of ['Tahta', 'Defter', 'Kitap']) {
    await app().addNote({ title, body: '', courseId: null, imageUri: pickedPhoto(title) });
  }
  const uriOf = (title) => app().notes.find((note) => note.title === title).imageUri;
  makeUnreadable(uriOf('Defter'));
  new File(uriOf('Kitap')).delete();
  const { notes, missing } = await attachNoteImages(app().notes);
  assert.equal(missing, 2);
  const backup = exportBackup(notes);
  await newPhone();
  await app().importBackup(backup);
  assert.equal(app().notes.length, 3);
  assert.equal(read(uriOf('Tahta')), 'Tahta');
});

test('fotoğrafı içermeyen yedekte not fotoğrafsız gelir', async () => {
  await app().addNote({ title: 'Tahta', body: '', courseId: null, imageUri: pickedPhoto('tahta') });
  const backup = exportBackup();
  await newPhone();
  await app().importBackup(backup);
  assert.equal(app().notes[0].imageUri, '');
});

test('yarıda kalan geri yükleme fotoğraf artığı bırakmaz, eldekini silmez', async () => {
  await app().addNote({ title: 'Tahta', body: '', courseId: null, imageUri: pickedPhoto('yedekteki') });
  const backup = JSON.parse(exportBackup((await attachNoteImages(app().notes)).notes));
  delete backup.notes[0].title;
  await newPhone();
  await app().addNote({ title: 'Bugün', body: '', courseId: null, imageUri: pickedPhoto('bugunku') });

  await assert.rejects(app().importBackup(JSON.stringify(backup)));

  const folder = fileURLToPath(new Directory(Paths.document, 'note-images').uri);
  assert.deepEqual(fs.readdirSync(folder).map((name) => fs.readFileSync(`${folder}/${name}`, 'utf8')), ['bugunku']);
});

test('fotoğraf değişince veya not silinince eski dosya telefonda kalmaz', async () => {
  await app().addNote({ title: 'Tahta', body: '', courseId: null, imageUri: pickedPhoto('ilk') });
  const { id, imageUri: first } = app().notes[0];

  await app().updateNote(id, { title: 'Tahta', body: 'aynı foto', courseId: null, imageUri: first });
  assert.equal(read(app().notes[0].imageUri), 'ilk');

  await app().updateNote(id, { title: 'Tahta', body: '', courseId: null, imageUri: pickedPhoto('ikinci') });
  const second = app().notes[0].imageUri;
  assert.equal(read(second), 'ikinci');
  assert.equal(exists(first), false);

  await app().removeNote(id);
  assert.equal(exists(second), false);
});

test('yarıda kalan silmenin fotoğrafı açılışta silinir, kullanılanlar kalır', async () => {
  for (const name of ['silinen', 'duran']) {
    await app().addNote({ title: name, body: '', courseId: null, imageUri: pickedPhoto(name) });
  }
  const [silinen, duran] = ['silinen', 'duran'].map((title) => app().notes.find((note) => note.title === title).imageUri);
  rawExec("DELETE FROM notes WHERE title = 'silinen'");
  await restart();
  assert.deepEqual([exists(silinen), exists(duran)], [false, true]);
});
