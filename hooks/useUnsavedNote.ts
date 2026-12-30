import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import type { UnsavedNote } from '@/lib/types';
import { createNoteKeeper } from '@/lib/unsavedNote';
import { useAppStore } from '@/store/useAppStore';

/**
 * Formdaki notu, kaydedilmeden uygulama kapanırsa kaybolmasın diye saklar. Form kapanınca siler;
 * uygulama kapatılırken form kapanmadığı için not kalır. Not, dönen işlevin içinde kaydedilir.
 */
export function useUnsavedNote(
  itemId: number | null,
  note: UnsavedNote | null,
  restored: boolean
): (work: () => Promise<void>) => Promise<void> {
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

  return keeper.save;
}
