import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { useAsk } from '@/lib/ask';
import { runAutoBackup } from '@/lib/phoneBackup';
import { addClass, app, newPhone } from './helpers/app.mjs';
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
