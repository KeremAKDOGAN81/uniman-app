import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { stringifyBackup } from '@/lib/backup';
import { themeFor } from '@/constants/theme';
import { app, newPhone, restart } from './helpers/app.mjs';

beforeEach(newPhone);

test('"Telefonla aynı" telefonun temasını izler, elle seçilen değişmez', () => {
  assert.equal(themeFor('system', 'dark'), 'dark');
  assert.equal(themeFor('system', 'light'), 'light');
  assert.equal(themeFor('system', null), 'light');
  assert.equal(themeFor('system', 'unspecified'), 'light');
  assert.equal(themeFor('light', 'dark'), 'light');
  assert.equal(themeFor('dark', 'light'), 'dark');
});

test('yeni kurulum telefonla aynı temada açılır, seçilen tema kalır', async () => {
  assert.equal(app().theme, 'system');
  for (const theme of ['dark', 'light', 'system']) {
    await app().setTheme(theme);
    await restart();
    assert.equal(app().theme, theme);
  }
});

test('tema yedekle taşınır, temasız yedek telefonla aynı açılır', async () => {
  await app().setTheme('dark');
  const koyu = stringifyBackup(app());
  await app().setTheme('system');
  const aynisi = stringifyBackup(app());
  await app().importBackup(koyu);
  assert.equal(app().theme, 'dark');
  await app().importBackup(aynisi);
  assert.equal(app().theme, 'system');
  await app().setTheme('dark');
  const { theme, ...temasiz } = JSON.parse(koyu);
  await app().importBackup(JSON.stringify(temasiz));
  assert.equal(app().theme, 'system');
});
