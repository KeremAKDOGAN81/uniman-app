import assert from 'node:assert/strict';
import { test } from 'node:test';

// Yolculukta uygulama arka planda açık kalır; öne gelince yeniden yüklenmesi buna bağlı.
test('uygulama açıldıktan sonra saat dilimi değişirse fark edilir', async () => {
  process.env.TZ = 'Europe/Istanbul';
  const { timeZoneChanged } = await import('@/lib/timeZone');
  assert.equal(timeZoneChanged(), false);
  process.env.TZ = 'America/New_York';
  assert.equal(timeZoneChanged(), true);
  process.env.TZ = 'Europe/Istanbul';
  assert.equal(timeZoneChanged(), false);
});
