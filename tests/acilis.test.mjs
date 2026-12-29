import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addClass, app, newPhone, restart } from './helpers/app.mjs';
import { resetDatabase, setDatabaseDown } from './helpers/expo-sqlite.mjs';

test('ilk kurulumda açılış iki kez tetiklenince veritabanı hatası olmaz', async () => {
  resetDatabase();
  await Promise.all([app().hydrate(), app().hydrate()]);
  assert.equal(app().ready, true);
});

test('kayıtlar okunamayınca uygulama boş açılmaz, yeniden denenince kayıtlar gelir', async () => {
  await newPhone();
  await app().saveProfile({ firstName: 'Deneme', lastName: '', department: '', university: '', year: '' });
  await addClass('Pazartesi', 'Fizik', '09:00', '10:00');

  setDatabaseDown(true);
  await restart();
  assert.deepEqual([app().ready, app().unreadable], [false, true]);
  await app().hydrate();
  assert.deepEqual([app().ready, app().unreadable], [false, true]);

  setDatabaseDown(false);
  await app().hydrate();
  assert.deepEqual([app().ready, app().unreadable], [true, false]);
  assert.equal(app().profile.firstName, 'Deneme');
  assert.deepEqual(app().courses.map((course) => course.name), ['Fizik']);
});
