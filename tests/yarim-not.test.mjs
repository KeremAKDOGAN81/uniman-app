import assert from 'node:assert/strict';
import { beforeEach, mock, test } from 'node:test';

import { createNoteKeeper } from '@/lib/unsavedNote';
import { app, exportBackup, newPhone, openCourse, restart } from './helpers/app.mjs';
import { clearCache, File, moveContainer, Paths, setAge } from './helpers/expo-file-system.mjs';
import { blockWrite, rawExec } from './helpers/expo-sqlite.mjs';

const YENI = { itemId: null, courseId: null, courseName: 'Fizik', title: 'Optik', body: 'Kırılma', imageUri: '' };
const yarimlar = () => app().unsavedNotes;
const yaz = async (title) => {
  await app().addNote({ title, body: '', courseId: null, imageUri: '' });
  return app().notes.find((note) => note.title === title);
};

beforeEach(async () => {
  mock.timers.reset();
  await newPhone();
});

test('uygulama kapanınca yarım kalan not durur, kaydedilince silinir', async () => {
  await app().keepUnsavedNote(YENI);
  await restart();
  assert.deepEqual(yarimlar(), [YENI]);
  await app().dropUnsavedNote(null);
  await restart();
  assert.deepEqual(yarimlar(), []);
});

test('her notun yarım kalanı ayrı durur', async () => {
  const eski = { ...YENI, itemId: (await yaz('Tahta')).id, title: 'Tahta, ek' };
  await app().keepUnsavedNote(YENI);
  await app().keepUnsavedNote(eski);
  await app().keepUnsavedNote({ ...eski, body: 'Devamı' });
  await restart();
  assert.deepEqual(yarimlar(), [YENI, { ...eski, body: 'Devamı' }]);
  await app().dropUnsavedNote(eski.itemId);
  assert.deepEqual(yarimlar(), [YENI]);
});

test('not, yarım kalanının silinmesiyle birlikte yazılır; silinemezse not da yazılmaz', async () => {
  const tahta = await yaz('Tahta');
  const eski = { ...YENI, itemId: tahta.id, title: 'Tahta, ek' };
  await app().keepUnsavedNote(YENI);
  await app().keepUnsavedNote(eski);
  const kaydet = [
    () => app().addNote({ courseId: null, title: 'Optik', body: '', imageUri: '' }),
    () => app().updateNote(tahta.id, { courseId: null, title: 'Tahta, ek', body: '', imageUri: '' }),
  ];
  const durum = () => [app().notes.map((note) => note.title), yarimlar()];

  const kaldir = blockWrite('INSERT', 'settings', "NEW.key = 'unsaved_notes'");
  for (const yazma of kaydet) await assert.rejects(yazma(), /disk is full/);
  assert.deepEqual(durum(), [['Tahta'], [YENI, eski]]);
  await restart();
  assert.deepEqual(durum(), [['Tahta'], [YENI, eski]]);

  kaldir();
  await kaydet[0]();
  assert.deepEqual(durum(), [['Optik', 'Tahta'], [eski]]);
  await kaydet[1]();
  assert.deepEqual(durum(), [['Optik', 'Tahta, ek'], []]);
  await restart();
  assert.deepEqual(durum(), [['Optik', 'Tahta, ek'], []]);
});

test('yarım notun seçilmiş fotoğrafı da durur, silinmişse not fotoğrafsız açılır', async () => {
  const foto = new File(Paths.cache, 'secilen.jpg');
  foto.writeSync('tahta');
  setAge(foto.uri, 48);
  await app().keepUnsavedNote({ ...YENI, imageUri: foto.uri });
  await restart();
  assert.equal(yarimlar()[0].imageUri, foto.uri);
  foto.delete();
  await restart();
  assert.deepEqual(yarimlar(), [YENI]);
});

test('düzenlenen notun fotoğrafı uygulama güncellenince de yerindedir', async () => {
  const foto = new File(Paths.cache, 'tahta.jpg');
  foto.writeSync('tahta');
  await app().addNote({ title: 'Tahta', body: '', courseId: null, imageUri: foto.uri });
  const [not] = app().notes;
  await app().keepUnsavedNote({ ...YENI, itemId: not.id, imageUri: not.imageUri });
  moveContainer();
  await restart();
  assert.equal(yarimlar()[0].imageUri, app().notes[0].imageUri);
  assert.equal(new File(yarimlar()[0].imageUri).exists, true);
});

test('yarım düzenlemede seçilen yeni fotoğraf silinmişse notun eski fotoğrafı kalır, kaldırılan geri gelmez', async () => {
  const foto = (ad) => {
    const dosya = new File(Paths.cache, ad);
    dosya.writeSync(ad);
    return dosya.uri;
  };
  await app().addNote({ title: 'Tahta', body: '', courseId: null, imageUri: foto('eski.jpg') });
  const [not] = app().notes;
  await app().keepUnsavedNote({ ...YENI, itemId: not.id, imageUri: foto('yeni.jpg') });
  clearCache();
  await restart();
  assert.equal(yarimlar()[0].imageUri, not.imageUri);
  await app().keepUnsavedNote({ ...YENI, itemId: not.id, imageUri: '' });
  await restart();
  assert.equal(yarimlar()[0].imageUri, '');
});

test('notu silinen ya da yedekle değişen yarım düzenleme kalmaz', async () => {
  const not = await yaz('Tahta');
  const yedek = exportBackup();
  await app().keepUnsavedNote({ ...YENI, itemId: not.id });
  await app().removeNote(not.id);
  await restart();
  assert.deepEqual(yarimlar(), []);
  await app().keepUnsavedNote(YENI);
  await app().importBackup(yedek);
  assert.deepEqual(yarimlar(), []);
});

test('dersi silinen yarım not derssiz açılır', async () => {
  const ders = await openCourse('Fizik');
  await app().keepUnsavedNote({ ...YENI, courseId: ders.id });
  await app().removeCourse(ders.id);
  await restart();
  assert.deepEqual(yarimlar(), [{ ...YENI, courseName: '' }]);
});

test('okunamayan yarım not uygulamanın açılmasını engellemez', async () => {
  rawExec("INSERT OR REPLACE INTO settings (key, value) VALUES ('unsaved_notes', '[{')");
  await restart();
  assert.deepEqual([app().ready, yarimlar()], [true, []]);
});

/** Formun saklama işleri, sırasıyla. */
function form(itemId, restored = false) {
  mock.timers.enable({ apis: ['setTimeout'] });
  const olan = [];
  const keeper = createNoteKeeper(itemId, restored, {
    keep: async ({ title }) => void olan.push(`sakla ${title}`),
    drop: async (id) => void olan.push(`sil ${id}`),
  });
  return { ...keeper, olan, bekle: () => mock.timers.tick(1000) };
}

test('yazmaya ara verilince bir kez saklanır, kapanınca silinir', () => {
  const { olan, change, bekle, finish } = form(null);
  change({ title: 'O' });
  change({ title: 'Op' });
  bekle();
  finish();
  finish();
  assert.deepEqual(olan, ['sakla Op', 'sil null']);
});

test('değişiklik yapılmayan form saklananlara dokunmaz', () => {
  const { olan, change, flush, bekle, finish } = form(5);
  change(null);
  bekle();
  flush();
  finish();
  assert.deepEqual(olan, []);
});

test('vazgeçilen not, form kapanırken ana ekrana dönülünce geri gelmez', () => {
  const { olan, change, flush, bekle, finish } = form(null);
  change({ title: 'Optik' });
  bekle();
  finish();
  flush();
  change({ title: 'Optik 2' });
  bekle();
  assert.deepEqual(olan, ['sakla Optik', 'sil null']);
});

test('kaydedilen notun yazılmayı bekleyen son hâli, form kapanırken de saklanmaz', async () => {
  const { olan, change, flush, bekle, save, finish } = form(null);
  change({ title: 'Optik' });
  await save(async () => {
    flush();
    bekle();
  });
  change({ title: 'Optik 2' });
  bekle();
  flush();
  finish();
  assert.deepEqual(olan, []);
});

test('kaydedilemeyen not saklanmayı sürdürür, vazgeçilince silinir', async () => {
  const { olan, change, bekle, save, finish } = form(null);
  change({ title: 'Optik' });
  await assert.rejects(save(async () => Promise.reject(new Error('Yer kalmadı'))));
  bekle();
  finish();
  assert.deepEqual(olan, ['sakla Optik', 'sil null']);
});

test('boş nota baştan başlanınca eski yarım not silinir', () => {
  const { olan, change, bekle, finish } = form(null, true);
  change(null);
  bekle();
  finish();
  assert.deepEqual(olan, ['sil null']);
});
