import { createContext, type ReactNode } from 'react';

/** Alttan açılan sayfanın içindeki forma verdikleri; sayfa dışındaki alanlarda etkisizdir. */
export type SheetForm = {
  /** Kaybolmaması gereken bir değişiklik oldu. */
  markEdited: () => void;
  whileSaving: <T>(work: () => Promise<T>) => Promise<T>;
  isSaving: () => boolean;
};

/** Kaydet düğmesinin yeri: formla birlikte kaymaz, klavyenin üstünde durur. Sayfa dışında yoktur. */
export const SheetFooterContext = createContext<((footer: ReactNode) => void) | null>(null);

export const SheetFormContext = createContext<SheetForm>({
  markEdited: () => {},
  whileSaving: (work) => work(),
  isSaving: () => false,
});
