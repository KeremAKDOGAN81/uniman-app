import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import type { UnsavedNote } from '@/lib/types';
import { createNoteKeeper } from '@/lib/unsavedNote';
import { useAppStore } from '@/store/useAppStore';

/**
 * Formdaki notu, kaydedilmeden uygulama kapanırsa kaybolmasın diye saklar. Form kapanınca siler;
 * uygulama kapatılırken form kapanmadığı için not kalır. Dönen işlev not kaydedilir edilmez çağrılır.
 */
export function useUnsavedNote(itemId: number | null, note: UnsavedNote | null, restored: boolean): () => void {
  const [keeper] = useState(() => {
    const { keepUnsavedNote, dropUnsavedNote } = useAppStore.getState();
    return createNoteKeeper(itemId, restored, { keep: keepUnsavedNote, drop: dropUnsavedNote });
  });
  const text = JSON.stringify(note);

  useEffect(() => {
    keeper.change(JSON.parse(text) as UnsavedNote | null);
  }, [keeper, text]);

  useEffect(() => {
    // Arka plandaki uygulamayı telefon haber vermeden kapatabilir.
    const listener = AppState.addEventListener('change', (state) => {
      if (state !== 'active') keeper.flush();
    });
    return () => {
      listener.remove();
      keeper.finish();
    };
  }, [keeper]);

  return keeper.finish;
}
