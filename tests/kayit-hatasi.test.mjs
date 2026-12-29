import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { answer, useAsk } from '@/lib/ask';
import { runAutoBackup, turnOffAutoBackup, turnOnAutoBackup } from '@/lib/phoneBackup';
import { addClass, app, newPhone } from './helpers/app.mjs';
import { setPicked } from './helpers/expo-file-system.mjs';
import { setDatabaseDown } from './helpers/expo-sqlite.mjs';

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
