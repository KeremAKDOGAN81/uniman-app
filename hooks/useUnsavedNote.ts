import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import type { UnsavedNote } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

/** Yazmaya ara verilince saklanır; her harfte yazmak gereksiz. */
const PAUSE = 600;

/**
 * Formdaki notu, kaydedilmeden uygulama kapanırsa kaybolmasın diye saklar. Form kapanınca, yani not
 * kaydedilince ya da vazgeçilince siler; uygulama kapatılırken form kapanmadığı için not kalır.
 * `note`, formda değişiklik yoksa null; o zaman başka bir notun yarım kalanına dokunulmaz.
 */
export function useUnsavedNote(note: UnsavedNote | null): void {
  const keep = useAppStore((state) => state.keepUnsavedNote);
  const latest = useRef<UnsavedNote | null>(null);
  const kept = useRef(false);
  const text = JSON.stringify(note);

  useEffect(() => {
    latest.current = JSON.parse(text) as UnsavedNote | null;
    if (latest.current) kept.current = true;
    if (!kept.current) return;
    const timer = setTimeout(() => void keep(latest.current), PAUSE);
    return () => clearTimeout(timer);
  }, [keep, text]);

  useEffect(() => {
    // Arka plandaki uygulamayı telefon haber vermeden kapatabilir.
    const listener = AppState.addEventListener('change', (state) => {
      if (state !== 'active' && kept.current) void keep(latest.current);
    });
    return () => {
      listener.remove();
      if (kept.current) void keep(null);
    };
  }, [keep]);
}
