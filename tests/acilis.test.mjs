import assert from 'node:assert/strict';
import { test } from 'node:test';

import { app } from './helpers/app.mjs';
import { resetDatabase } from './helpers/expo-sqlite.mjs';

test('ilk kurulumda açılış iki kez tetiklenince veritabanı hatası olmaz', async () => {
  resetDatabase();
  await Promise.all([app().hydrate(), app().hydrate()]);
  assert.equal(app().ready, true);
});
