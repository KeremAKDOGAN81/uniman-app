import { createContext } from 'react';

/** Alttan açılan sayfanın içindeki forma verdikleri; sayfa dışındaki alanlarda etkisizdir. */
export type SheetForm = {
  /** Kaybolmaması gereken bir değişiklik oldu. */
  markEdited: () => void;
  whileSaving: <T>(work: () => Promise<T>) => Promise<T>;
};

export const SheetFormContext = createContext<SheetForm>({
  markEdited: () => {},
  whileSaving: (work) => work(),
});
