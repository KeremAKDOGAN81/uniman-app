import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setAppState } from 'react-native';

import { startClock } from '@/lib/clock';

// Telefon uyurken sayaç durur; ertesi gün açılan uygulama eski günü göstermemeli.
test('saat, uygulama öne gelince beklemeden yenilenir', (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  let ticks = 0;
  const stop = startClock(15000, () => ticks++);
  setAppState('background');
  assert.equal(ticks, 0);
  setAppState('active');
  assert.equal(ticks, 1);
  t.mock.timers.tick(15000);
  assert.equal(ticks, 2);

  stop();
  setAppState('active');
  t.mock.timers.tick(60000);
  assert.equal(ticks, 2);
});
