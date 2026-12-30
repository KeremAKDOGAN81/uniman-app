import assert from 'node:assert/strict';
import fs from 'node:fs';
import { beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { useAsk } from '@/lib/ask';
import { BackupError } from '@/lib/backup';
import { importBackupText } from '@/lib/backupFile';
import { addClass, app, exportBackup, exportBackupFile, newPhone, restart, restoreFile } from './helpers/app.mjs';
import { clearCache, Directory, File, makeUnreadable, moveContainer, Paths } from './helpers/expo-file-system.mjs';
import { scheduled } from './helpers/expo-notifications.mjs';
import { blockWrite, rawExec } from './helpers/expo-sqlite.mjs';

beforeEach(newPhone);

function pickedPhoto(content, name = content) {
  const file = new File(Paths.cache, `${name}.jpg`);
  file.writeSync(content);
  return file.uri;
}
const addNote = (title, imageUri = '') => app().addNote({ title, body: '', courseId: null, imageUri });
const uriOf = (title) => app().notes.find((note) => note.title === title).imageUri;
const read = (uri) => fs.readFileSync(fileURLToPath(uri), 'utf8');
const exists = (uri) => new File(uri).exists;
const kept = () => new Directory(Paths.document, 'note-images').list().map((file) => read(file.uri));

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

test('kurtarılan fotoğrafın adresi yazılamazsa uygulama yine açılır, kopyası kalmaz', async () => {
  await addClass('Pazartesi', 'Fizik', '09:00', '10:00', { remindMinutes: 60 });
  const photo = pickedPhoto('eski');
  rawExec(`INSERT INTO notes (title, body, created_at, image_uri) VALUES ('Eski', '', '2026-10-01T10:00:00.000Z', '${photo}')`);
  const unblock = blockWrite('UPDATE', 'notes');
  for (let i = 0; i < 2; i++) {
    scheduled.clear();
    await restart();
    assert.deepEqual([app().ready, app().unreadable, uriOf('Eski')], [true, false, photo]);
    assert.deepEqual(kept(), []);
    assert.notEqual(scheduled.size, 0);
  }

  unblock();
  await restart();
  assert.notEqual(uriOf('Eski'), photo);
  assert.deepEqual(kept(), ['eski']);
});

test('yeni telefona yüklenen yedekte fotoğraf da gelir', async () => {
  // Fotoğrafın içinde satır sonu ve yazı olmayan baytlar da bulunur.
  const photo = Buffer.from([0xff, 0xd8, 10, 0, 10, 49, 10, 0xff]);
  await addNote('Şığ tahta', pickedPhoto(photo, 'ilk'));
  await addNote('Fotoğrafsız');
  await addNote('Defter', pickedPhoto('defter'));
  const { bytes, missing } = await exportBackupFile();
  assert.equal(missing, 0);

  await newPhone();
  await restoreFile(bytes);

  assert.deepEqual(app().notes.map((note) => note.title), ['Defter', 'Fotoğrafsız', 'Şığ tahta']);
  assert.deepEqual(fs.readFileSync(fileURLToPath(uriOf('Şığ tahta'))), photo);
  assert.equal(uriOf('Fotoğrafsız'), '');
  assert.equal(read(uriOf('Defter')), 'defter');
});

test('ilk satırı uzun yedek dosyası da okunur', async () => {
  await app().addNote({ title: 'Uzun', body: 'ğ'.repeat(200_000), courseId: null, imageUri: pickedPhoto('uzun') });
  const { bytes } = await exportBackupFile();
  await newPhone();
  await restoreFile(bytes);
  assert.equal(app().notes[0].body, 'ğ'.repeat(200_000));
  assert.equal(read(uriOf('Uzun')), 'uzun');
});

test('seçilen dosyanın geçici kopyası onay beklerken silinse de yedek yüklenir', async () => {
  await addNote('Tahta', pickedPhoto('tahta'));
  const { bytes } = await exportBackupFile();
  await newPhone();
  await restoreFile(bytes, clearCache);
  assert.equal(read(uriOf('Tahta')), 'tahta');
});

for (const [kind, restore] of [['dosyadan', restoreFile], ['metinden', (bytes) => importBackupText(Buffer.from(bytes).toString().split('\n')[0])]]) {
  test(`yedek yazılırken ${kind} geri yükleme başlatılırsa ikisi de eksiksiz biter`, async () => {
    await addNote('Gelen', pickedPhoto('gelen'));
    const incoming = (await exportBackupFile()).bytes;
    await newPhone();
    const titles = ['Bir', 'İki', 'Üç', 'Dört'];
    for (const title of titles) await addNote(title, pickedPhoto(title));

    const backup = exportBackupFile();
    const loading = restore(incoming);
    const { bytes, missing } = await backup;
    await loading;
    assert.deepEqual(app().notes.map((note) => note.title), ['Gelen']);

    assert.equal(missing, 0);
    await newPhone();
    await restoreFile(bytes);
    assert.deepEqual(titles.map((title) => read(uriOf(title))), titles);
  });
}

test('geri yükleme sürerken alınan yedekte yeni kayıtlar bulunur', async () => {
  await addNote('Gelen', pickedPhoto('gelen'));
  const incoming = (await exportBackupFile()).bytes;
  await newPhone();
  await addNote('Eski', pickedPhoto('eski'));

  const loading = restoreFile(incoming);
  const { bytes, missing } = await exportBackupFile();
  await loading;

  assert.equal(missing, 0);
  await newPhone();
  await restoreFile(bytes);
  assert.equal(read(uriOf('Gelen')), 'gelen');
});

test('okunamayan fotoğraf yedeği durdurmaz, sayısı söylenir', async () => {
  for (const title of ['Tahta', 'Defter', 'Kitap']) await addNote(title, pickedPhoto(title));
  makeUnreadable(uriOf('Defter'));
  new File(uriOf('Kitap')).delete();
  const { bytes, missing } = await exportBackupFile();
  assert.equal(missing, 2);
  await newPhone();
  await restoreFile(bytes);
  assert.deepEqual([uriOf('Defter'), uriOf('Kitap')], ['', '']);
  assert.equal(read(uriOf('Tahta')), 'Tahta');
});

test('yazı olarak paylaşılan yedekte not fotoğrafsız gelir', async () => {
  await addNote('Tahta', pickedPhoto('tahta'));
  const backup = exportBackup();
  await newPhone();
  await app().importBackup(backup);
  assert.equal(uriOf('Tahta'), '');
  // Aynı yazı dosyaya kaydedilip oradan da yüklenebilir.
  await newPhone();
  await restoreFile(Buffer.from(`${backup}\n`));
  assert.equal(uriOf('Tahta'), '');
});

test('yarıda kalan geri yükleme fotoğraf artığı bırakmaz, eldekini silmez', async () => {
  await addNote('Tahta', pickedPhoto('yedekteki'));
  await addNote('Defter', pickedPhoto('ikinci'));
  const { bytes } = await exportBackupFile();
  await newPhone();
  await addNote('Bugün', pickedPhoto('bugunku'));

  const cut = [1, 'yedekteki'.length, 'yedekteki'.length + 3, 'ikinci'.length + 12];
  for (const length of cut) await assert.rejects(restoreFile(bytes.slice(0, -length)), BackupError);
  await assert.rejects(restoreFile(Buffer.from(Buffer.from(bytes).toString().replace('"title":"Tahta"', '"x":1'))));

  assert.deepEqual(app().notes.map((note) => note.title), ['Bugün']);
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

test('seçilen fotoğrafın dosyası gitmişse not kaydedilmez, eskisi silinmez', async () => {
  useAsk.setState({ queue: [] });
  await addNote('Tahta', pickedPhoto('ilk'));
  const [saved] = app().notes;
  const picked = pickedPhoto('ikinci');
  clearCache();

  for (const save of [
    () => app().updateNote(saved.id, { title: 'Tahta 2', body: '', courseId: null, imageUri: picked }),
    () => app().addNote({ title: 'Yeni', body: '', courseId: 'Fizik', imageUri: picked }),
  ]) {
    await assert.rejects(save());
    const [{ title, message }, ...others] = useAsk.getState().queue;
    assert.deepEqual([title, message, others], ['Fotoğraf bulunamadı', 'Fotoğrafı yeniden seç.', []]);
    useAsk.setState({ queue: [] });
    await restart();
    assert.deepEqual([app().notes, app().courses, kept()], [[saved], [], ['ilk']]);
  }

  // Yeniden seçince kaydedilir.
  await app().updateNote(saved.id, { title: 'Tahta 2', body: '', courseId: null, imageUri: pickedPhoto('ikinci') });
  assert.deepEqual([app().notes[0].title, kept()], ['Tahta 2', ['ikinci']]);
});

test('nottan kaldırılan fotoğrafın dosyası da silinir', async () => {
  await addNote('Tahta', pickedPhoto('ilk'));
  await app().updateNote(app().notes[0].id, { title: 'Tahta', body: '', courseId: null, imageUri: '' });
  assert.deepEqual([app().notes[0].imageUri, kept()], ['', []]);
});

test('fotoğrafı çoktan kaybolmuş not yine düzenlenir', async () => {
  useAsk.setState({ queue: [] });
  await addNote('Tahta', pickedPhoto('ilk'));
  const { id, imageUri } = app().notes[0];
  new File(imageUri).delete();
  await app().updateNote(id, { title: 'Tahta 2', body: '', courseId: null, imageUri });
  assert.deepEqual([app().notes[0].title, app().notes[0].imageUri], ['Tahta 2', '']);
  assert.deepEqual(useAsk.getState().queue, []);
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
