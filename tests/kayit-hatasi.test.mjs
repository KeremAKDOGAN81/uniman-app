import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { answer, useAsk } from '@/lib/ask';
import { runAutoBackup, turnOffAutoBackup, turnOnAutoBackup } from '@/lib/phoneBackup';
import { addClass, app, newPhone, restart } from './helpers/app.mjs';
import { setPicked } from './helpers/expo-file-system.mjs';
import { rawExec, setDatabaseDown } from './helpers/expo-sqlite.mjs';

const uyarilar = () => useAsk.getState().queue.map(({ title }) => title);

beforeEach(async () => {
  await newPhone();
  await addClass('Pazartesi', 'Fizik', '09:00', '10:00');
  useAsk.setState({ queue: [] });
});

test('değişiklik yazılamazsa söylenir, hata forma da gider', async () => {
  const [ders] = app().slots;
  setDatabaseDown(true);
  await assert.rejects(app().removeScheduleItem(ders.id));
  assert.deepEqual(uyarilar(), ['Değişiklik kaydedilemedi']);
  assert.equal(app().slots.length, 1);
});

/** Koşula uyan kayıt yazılamaz; dönen işlev engeli kaldırır. */
const engelle = (when, table, condition) => {
  rawExec(`CREATE TRIGGER engel BEFORE ${when} ON ${table} WHEN ${condition} BEGIN SELECT RAISE(ABORT, 'database or disk is full'); END;`);
  return () => rawExec('DROP TRIGGER engel');
};

test('yeni ders notuyla birlikte yazılır; yazılamazsa hiç eklenmez, ikinci deneme ekler', async () => {
  const kaydet = () => app().addCourse(app().activeTermId, 'Kimya', { credits: 5, letter: 'AA', score100: 92 });
  const kaldir = engelle('INSERT', 'courses', 'NEW.credits = 5');
  await assert.rejects(kaydet(), /disk is full/);
  assert.deepEqual(uyarilar(), ['Değişiklik kaydedilemedi']);
  await restart();
  assert.deepEqual(app().courses.map(({ name }) => name), ['Fizik']);

  kaldir();
  const kimya = await kaydet();
  assert.deepEqual([kimya.name, kimya.credits, kimya.letter, kimya.score100, kimya.repeatsId], ['Kimya', 5, 'AA', 92, null]);
  await restart();
  assert.deepEqual(app().courses.find(({ id }) => id === kimya.id), kimya);
  assert.equal(await kaydet(), 'duplicate');
});

for (const [ne, ...engel] of [
  ['tarihleri', 'UPDATE', 'terms', "NEW.starts_on = '2027-02-08'"],
  ['etkin olduğu', 'INSERT', 'settings', "NEW.key = 'active_term_id'"],
]) {
  test(`arşivdeki dönem tarihleriyle birlikte etkinleşir; ${ne} yazılamazsa hiçbiri değişmez`, async () => {
    const guz = app().activeTermId;
    await app().addPastTerm({ name: '2020-2021 Bahar', startsOn: null, endsOn: null });
    const bahar = app().terms.find(({ id }) => id !== guz).id;
    const durum = () => [app().activeTermId, app().terms.find(({ id }) => id === bahar).startsOn];
    const etkinlestir = () => app().activateTerm(bahar, { startsOn: '2027-02-08', endsOn: '2027-05-28' });

    const kaldir = engelle(...engel);
    await assert.rejects(etkinlestir(), /disk is full/);
    assert.deepEqual(durum(), [guz, null]);
    await restart();
    assert.deepEqual(durum(), [guz, null]);

    kaldir();
    await etkinlestir();
    assert.deepEqual(durum(), [bahar, '2027-02-08']);
    await restart();
    assert.deepEqual(durum(), [bahar, '2027-02-08']);
  });
}

test('aynı uyarı ekrandayken ikinci kez çıkmaz', async () => {
  setDatabaseDown(true);
  await Promise.allSettled([app().ensureCourse('Kimya'), app().setTheme('dark')]);
  assert.deepEqual(uyarilar(), ['Değişiklik kaydedilemedi']);
});

test('kullanıcının başlatmadığı işlerde uyarı çıkmaz', async () => {
  setDatabaseDown(true);
  await Promise.allSettled([app().refreshOnFocus(), app().hydrate(), app().setBackupPlan({ writing: '' }), runAutoBackup()]);
  await assert.rejects(app().importBackup('{}'));
  assert.deepEqual(uyarilar(), []);
});

test('otomatik yedek açılıp kapatılırken yazılamazsa söylenir', async () => {
  setDatabaseDown(true);
  await turnOffAutoBackup();
  assert.deepEqual(uyarilar(), ['Değişiklik kaydedilemedi']);
  useAsk.setState({ queue: [] });
  await turnOnAutoBackup();
  assert.deepEqual(uyarilar(), ['Değişiklik kaydedilemedi']);
});

test('yedek klasörü yazılamazsa söylenir', async () => {
  setPicked('content://com.android.externalstorage.documents/tree/primary%3ADocuments');
  await turnOnAutoBackup();
  const [soru] = useAsk.getState().queue;
  setDatabaseDown(true);
  answer(soru.id, soru.answers.find(({ text }) => text === 'Klasör seç'));
  for (let i = 0; i < 20; i++) await new Promise(setImmediate);
  assert.deepEqual(uyarilar(), ['Değişiklik kaydedilemedi']);
});

test('günü gelen yedek yazılamıyorsa uyarı her açılışta üst üste binmez', async () => {
  await app().saveProfile({ firstName: 'Deneme', lastName: 'Kişi', department: 'Bölüm', university: '', year: '' });
  await app().setBackupPlan({ auto: true, folder: 'content://com.android.externalstorage.documents/tree/primary%3ADocuments', next: '2020-01-01' });
  setDatabaseDown(true);
  await runAutoBackup();
  await runAutoBackup();
  assert.deepEqual(uyarilar(), ['Otomatik yedek alınamadı']);
});
