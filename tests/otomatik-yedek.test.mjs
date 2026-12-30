import assert from 'node:assert/strict';
import fs from 'node:fs';
import { beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { answer, useAsk } from '@/lib/ask';
import { backUpNow, folderName, runAutoBackup, turnOnAutoBackup } from '@/lib/phoneBackup';
import { addClass, app, newPhone, restart, restoreFile, setNow } from './helpers/app.mjs';
import { Directory, File, Paths, removeFolder, setFreeBytes, setPicked, setStorageDown } from './helpers/expo-file-system.mjs';
import { blockWrite } from './helpers/expo-sqlite.mjs';

const BELGELER = 'content://com.android.externalstorage.documents/tree/primary%3ADocuments';
const files = (folder = BELGELER) => new Directory(folder).list().map((file) => file.name).sort();
const questions = () => useAsk.getState().queue.map(({ title }) => title);

/** Sorudaki düğmeye basar, başlattığı iş bitene kadar bekler. */
async function press(text) {
  const [question] = useAsk.getState().queue;
  answer(question.id, question.answers.find((item) => item.text === text));
  for (let i = 0; i < 50; i++) await new Promise(setImmediate);
}
/** Uygulama o gün açılır. */
async function openOn(day) {
  setNow(`${day}T10:00:00`);
  await restart();
  await runAutoBackup();
}

beforeEach(async () => {
  useAsk.setState({ queue: [] });
  setNow('2026-10-01T10:00:00');
  await newPhone();
  await app().saveProfile({ firstName: 'Deneme', lastName: 'Kişi', department: 'Bölüm', university: '', year: '' });
  await addClass('Pazartesi', 'Fizik', '09:00', '10:00');
});

test('açılınca hemen yedek alınır, sonra 3 ayda bir', async () => {
  setPicked(BELGELER);
  await turnOnAutoBackup();
  await press('Klasör seç');
  assert.deepEqual(files(), ['uniman-otomatik-2026-10-01.uniman']);

  await openOn('2026-12-31');
  assert.equal(files().length, 1);
  await openOn('2027-01-01');
  await openOn('2027-01-02');
  assert.deepEqual(files(), ['uniman-otomatik-2026-10-01.uniman', 'uniman-otomatik-2027-01-01.uniman']);
  assert.deepEqual(questions(), []);
});

test('otomatik yedek başka telefona fotoğraflarıyla yüklenir', async () => {
  const photo = new File(Paths.cache, 'tahta.jpg');
  photo.writeSync('tahta');
  await app().addNote({ title: 'Tahta', body: '', courseId: null, imageUri: photo.uri });
  setPicked(BELGELER);
  await turnOnAutoBackup();
  await press('Klasör seç');
  const bytes = await new Directory(BELGELER).list()[0].bytes();

  await newPhone();
  await restoreFile(bytes);

  assert.equal(app().courses[0].name, 'Fizik');
  assert.equal(fs.readFileSync(fileURLToPath(app().notes[0].imageUri), 'utf8'), 'tahta');
});

test('son 3 otomatik yedek kalır, kullanıcının aldığı silinmez', async () => {
  setPicked(BELGELER);
  await backUpNow();
  await press('Klasör seç');
  assert.deepEqual(files(), ['uniman-yedek-2026-10-01.uniman']);
  for (const day of ['2027-01-01', '2027-04-01', '2027-07-01', '2027-10-01']) await openOn(day);
  assert.deepEqual(files(), [
    'uniman-otomatik-2027-04-01.uniman',
    'uniman-otomatik-2027-07-01.uniman',
    'uniman-otomatik-2027-10-01.uniman',
    'uniman-yedek-2026-10-01.uniman',
  ]);
});

test('silinip aynı gün yeniden alınan yedek de son 3 içinde sayılır', async () => {
  setPicked(BELGELER);
  await turnOnAutoBackup();
  await press('Klasör seç');
  new Directory(BELGELER).list()[0].delete();
  await app().setBackupPlan({ next: '2026-10-01' });
  await runAutoBackup();
  for (const day of ['2027-01-01', '2027-04-01']) await openOn(day);
  assert.deepEqual(files(), [
    'uniman-otomatik-2026-10-01.uniman',
    'uniman-otomatik-2027-01-01.uniman',
    'uniman-otomatik-2027-04-01.uniman',
  ]);
});

test('klasör seçilmediyse 3 ay sonra bir kez sorulur', async () => {
  await openOn('2026-12-31');
  assert.deepEqual(questions(), []);
  await openOn('2027-01-01');
  assert.deepEqual(questions(), ['Kayıtların yedeklensin mi?']);
  await press('Şimdi değil');
  await openOn('2027-03-31');
  assert.deepEqual(questions(), []);

  await openOn('2027-04-01');
  setPicked(BELGELER);
  await press('Klasör seç');
  assert.deepEqual(files(), ['uniman-otomatik-2027-04-01.uniman']);
});

test('açılış ve öne gelme aynı ana denk gelirse bir kez sorulur', async () => {
  setNow('2027-01-01T10:00:00');
  await restart();
  await Promise.all([runAutoBackup(), runAutoBackup()]);
  assert.deepEqual(questions(), ['Kayıtların yedeklensin mi?']);
});

test('yazarken kapanan uygulamanın yarım dosyası sonraki yedekte silinir', async () => {
  const photo = new File(Paths.cache, 'tahta.jpg');
  photo.writeSync('tahta');
  await app().addNote({ title: 'Tahta', body: '', courseId: null, imageUri: photo.uri });
  setPicked(BELGELER);
  await turnOnAutoBackup();
  await press('Klasör seç');

  setNow('2026-10-02T10:00:00');
  const saving = backUpNow();
  for (let i = 0; i < 50 && !app().backupPlan.writing; i++) await new Promise(setImmediate);
  const { writing } = app().backupPlan;
  await saving;
  assert.equal(app().backupPlan.writing, '');
  assert.deepEqual(files(), ['uniman-otomatik-2026-10-01.uniman', 'uniman-yedek-2026-10-02.uniman']);

  // Uygulama yazma bitmeden kapanmış olsaydı bu adres silinmeden kalırdı.
  await app().setBackupPlan({ writing });
  setNow('2026-10-03T10:00:00');
  await restart();
  await backUpNow();
  assert.deepEqual(files(), ['uniman-otomatik-2026-10-01.uniman', 'uniman-yedek-2026-10-03.uniman']);
});

test('kapatılınca ne yedek alınır ne sorulur', async () => {
  setPicked(BELGELER);
  await turnOnAutoBackup();
  await press('Klasör seç');
  await app().setBackupPlan({ auto: false });
  await openOn('2027-06-01');
  assert.equal(files().length, 1);
  assert.deepEqual(questions(), []);

  await turnOnAutoBackup();
  assert.equal(files().length, 2);
});

test('hiç kayıt yokken sorulmaz', async () => {
  await app().removeCourse(app().courses[0].id);
  await openOn('2027-06-01');
  assert.deepEqual(questions(), []);
});

test('telefonda yer kalmazsa yarım dosya kalmaz, eskiler durur, bir hafta sonra yeniden denenir', async () => {
  setPicked(BELGELER);
  await turnOnAutoBackup();
  await press('Klasör seç');
  const photo = new File(Paths.cache, 'tahta.jpg');
  photo.writeSync('x'.repeat(5000));
  await app().addNote({ title: 'Tahta', body: '', courseId: null, imageUri: photo.uri });

  setFreeBytes(3000);
  await openOn('2027-01-01');
  assert.deepEqual(questions(), ['Otomatik yedek alınamadı']);
  assert.deepEqual(files(), ['uniman-otomatik-2026-10-01.uniman']);
  await press('Tamam');

  await openOn('2027-01-07');
  assert.deepEqual(questions(), []);
  setFreeBytes(Infinity);
  await openOn('2027-01-08');
  assert.deepEqual(files(), ['uniman-otomatik-2026-10-01.uniman', 'uniman-otomatik-2027-01-08.uniman']);
});

test('yazılan dosyanın adresi saklanamazsa boş dosya kalmaz, sonra yeniden alınır', async () => {
  setPicked(BELGELER);
  await turnOnAutoBackup();
  await press('Klasör seç');

  setNow('2026-10-02T10:00:00');
  // Yalnızca adres ya da, telefonda hiç yer yoksa, hiçbir ayar yazılamaz.
  for (const condition of [`NEW.value NOT LIKE '%"writing":""%'`, '1']) {
    const unblock = blockWrite('INSERT', 'settings', condition);
    await backUpNow();
    assert.deepEqual(questions(), ['Yedek alınamadı']);
    assert.deepEqual(files(), ['uniman-otomatik-2026-10-01.uniman']);
    unblock();
    await press('Tamam');
  }

  await backUpNow();
  assert.deepEqual(questions(), []);
  assert.deepEqual(files(), ['uniman-otomatik-2026-10-01.uniman', 'uniman-yedek-2026-10-02.uniman']);
});

test('yarım dosya o an silinemezse sonraki yedekte silinir', async () => {
  setPicked(BELGELER);
  await turnOnAutoBackup();
  await press('Klasör seç');
  const photo = new File(Paths.cache, 'tahta.jpg');
  photo.writeSync('x'.repeat(5000));
  await app().addNote({ title: 'Tahta', body: '', courseId: null, imageUri: photo.uri });

  setFreeBytes(3000);
  setStorageDown(true);
  await openOn('2027-01-01');
  assert.deepEqual(files(), ['uniman-otomatik-2026-10-01.uniman', 'uniman-otomatik-2027-01-01.uniman']);

  setFreeBytes(Infinity);
  setStorageDown(false);
  await openOn('2027-01-08');
  assert.deepEqual(files(), ['uniman-otomatik-2026-10-01.uniman', 'uniman-otomatik-2027-01-08.uniman']);
});

test('klasör silindiyse söylenir, yenisi seçilince yedek oraya alınır', async () => {
  setPicked(BELGELER);
  await backUpNow();
  await press('Klasör seç');
  removeFolder(BELGELER);
  await backUpNow();
  assert.deepEqual(questions(), ['Yedek alınamadı']);

  const yeni = `${BELGELER}%2FOkul`;
  setPicked(yeni);
  await press('Klasör seç');
  assert.deepEqual(files(yeni), ['uniman-yedek-2026-10-01.uniman']);
  assert.deepEqual(questions(), []);
});

test('bulut uygulamasının klasörüne yedek alınmaz', async () => {
  const bulut = 'content://com.ornek.bulut.documents/tree/kok';
  setPicked(bulut);
  await turnOnAutoBackup();
  await press('Klasör seç');
  assert.deepEqual(questions(), ['Bu klasör kullanılamıyor']);
  assert.deepEqual(files(bulut), []);
  assert.equal(app().backupPlan.folder, '');
});

test('klasör seçmekten vazgeçilince bir şey değişmez', async () => {
  await backUpNow();
  await press('Klasör seç');
  assert.deepEqual(questions(), []);
  assert.equal(app().backupPlan.folder, '');
});

test('klasörün adı adresinden okunur', () => {
  assert.equal(folderName(BELGELER), 'Documents');
  assert.equal(folderName(`${BELGELER}%2FOkul%20i%C5%9Fleri/`), 'Okul işleri');
  assert.equal(folderName('content://com.android.externalstorage.documents/tree/1234-5678%3A'), 'Hafıza kartı');
  assert.equal(folderName('content://com.android.externalstorage.documents/tree/home%3A'), 'Belgeler');
});
