import { Alert, Platform } from 'react-native';
import { create } from 'zustand';

export type Answer = { text: string; style?: 'cancel' | 'destructive'; onPress?: () => void };
export type Question = { id: number; title: string; message: string; answers: Answer[] };

/** Ekrandaki soru ve arkasında bekleyenler. */
export const useAsk = create<{ queue: Question[] }>(() => ({ queue: [] }));

let lastId = 0;

/**
 * Uyarı ya da soru gösterir. Android'in kendi penceresi düğmeleri büyük harfe çevirip
 * telefonun dili Türkçe değilse "ŞIMDI" gibi bozuyor; orada AskHost çizer.
 */
export function ask(title: string, message: string, answers: Answer[] = [{ text: 'Tamam' }]): void {
  if (Platform.OS !== 'android') {
    Alert.alert(title, message, answers);
    return;
  }
  const question = { id: ++lastId, title, message, answers };
  useAsk.setState(({ queue }) => ({ queue: [...queue, question] }));
}

export function answer(id: number, picked: Answer): void {
  if (useAsk.getState().queue[0]?.id !== id) return;
  useAsk.setState(({ queue }) => ({ queue: queue.slice(1) }));
  picked.onPress?.();
}

/** Aynı başlıklı uyarı zaten ekrandaysa ikincisi çıkmaz. */
export function askOnce(title: string, message: string, answers?: Answer[]): void {
  if (!useAsk.getState().queue.some((question) => question.title === title)) ask(title, message, answers);
}

/** Bir kayıt yazılamadı. */
export function tellNotSaved(): void {
  askOnce('Değişiklik kaydedilemedi', 'Telefonda boş yer kaldığından emin ol, sonra yeniden dene.');
}

/** Geri tuşunun ve boşluğa dokunmanın yerine geçen cevap. */
export function quietAnswer({ answers }: Question): Answer | null {
  return answers.find((item) => item.style === 'cancel') ?? (answers.length === 1 ? answers[0] : null);
}
