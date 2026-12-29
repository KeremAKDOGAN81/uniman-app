import assert from 'node:assert/strict';
import fs from 'node:fs';
import { beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { backupFileName } from '@/lib/phoneBackup';
import { app, newPhone, restart } from './helpers/app.mjs';
import { Directory, File, makeUnreadable, Paths, setAge, setFreeBytes, setStorageDown } from './helpers/expo-file-system.mjs';

beforeEach(newPhone);

/** Geçici klasörde bu kadar saat önce yazılmış bir dosya. */
function temporary(name, hours, folder = '') {
  const parent = new Directory(Paths.cache, folder);
  parent.create({ idempotent: true });
  const file = new File(parent, name);
  file.writeSync(name);
  setAge(file.uri, hours);
  return file;
}
const names = (files) => files.filter((file) => file.exists).map((file) => file.name);

test('bir günden eski yedek ve seçici kopyaları açılışta silinir', async () => {
  const old = [
    temporary(backupFileName('yedek'), 25),
    temporary('foto.jpg', 25, 'ImagePicker'),
    temporary('kucuk.jpg', 25, 'ImageManipulator'),
    temporary('gelen.uniman', 25, 'DocumentPicker'),
  ];
  await restart();
  assert.deepEqual(names(old), []);
});

test('bir gün dolmadan silinmez, paylaşılan yedek hâlâ okunuyor olabilir', async () => {
  const fresh = [
    temporary(backupFileName('yedek'), 23),
    temporary('foto.jpg', 23, 'ImagePicker'),
    temporary('gelen.uniman', 23, 'DocumentPicker'),
  ];
  await restart();
  assert.equal(names(fresh).length, 3);
});

test('başkasının geçici dosyalarına ve klasörlerine dokunulmaz', async () => {
  const others = [temporary('foto.jpg', 1000), temporary('yazi.ttf', 1000, 'baska'), temporary('eski.uniman', 1000, 'baska')];
  temporary('foto.jpg', 1000, 'ImagePicker');
  await restart();
  assert.equal(names(others).length, 3);
  assert.equal(new Directory(Paths.cache, 'ImagePicker').exists, true);
});

test('kopyalanamayan not fotoğrafı eskise de silinmez, yer açılınca kurtarılır', async () => {
  const photo = temporary('tahta.jpg', 0, 'ImagePicker');
  setFreeBytes(0);
  await app().addNote({ title: 'Tahta', body: '', courseId: null, imageUri: photo.uri });
  assert.equal(app().notes[0].imageUri, photo.uri);
  setAge(photo.uri, 48);

  await restart();
  assert.equal(photo.exists, true);

  setFreeBytes(Infinity);
  await restart();
  assert.notEqual(app().notes[0].imageUri, photo.uri);
  assert.equal(fs.readFileSync(fileURLToPath(app().notes[0].imageUri), 'utf8'), 'tahta.jpg');
  assert.equal(photo.exists, false);
});

test('tarihi öğrenilemeyen dosya silinmez', async () => {
  const file = temporary('foto.jpg', 48, 'ImagePicker');
  makeUnreadable(file.uri);
  await restart();
  assert.equal(file.exists, true);
});

test('silinemeyen dosya ötekilerin silinmesini durdurmaz', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const stuck = temporary(backupFileName('yedek'), 48);
  const others = [temporary('foto.jpg', 48, 'ImagePicker'), temporary('gelen.uniman', 48, 'DocumentPicker')];
  const remove = File.prototype.delete;
  t.mock.method(File.prototype, 'delete', function () {
    if (this.uri === stuck.uri) throw new Error('Silinemedi');
    remove.call(this);
  });
  await restart();
  assert.equal(stuck.exists, true);
  assert.deepEqual(names(others), []);
});

test('geçici dosya silinemese de uygulama açılır', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  const file = temporary(backupFileName('yedek'), 48);
  setStorageDown(true);
  await restart();
  assert.equal(app().ready, true);
  assert.equal(file.exists, true);
  assert.equal(warn.mock.callCount(), 1);
});
