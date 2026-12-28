import { useEffect, useState } from 'react';

import { startClock } from '@/lib/clock';

export function useClock(intervalMs = 15000): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => startClock(intervalMs, () => setNow(new Date())), [intervalMs]);

  return now;
}
