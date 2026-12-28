import { AppState } from 'react-native';

/** `tick`'i belli aralıklarla ve uygulama öne gelince çağırır; dönen fonksiyon durdurur. Telefon uyurken aralıklar işlemez. */
export function startClock(intervalMs: number, tick: () => void): () => void {
  const id = setInterval(tick, intervalMs);
  const listener = AppState.addEventListener('change', (state) => {
    if (state === 'active') tick();
  });
  return () => {
    clearInterval(id);
    listener.remove();
  };
}
