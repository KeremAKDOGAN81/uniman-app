import { ask } from '@/lib/ask';

export function confirmDelete(
  title: string,
  message: string,
  onConfirm: () => void | Promise<void>
): void {
  ask(title, message, [
    { text: 'Vazgeç', style: 'cancel' },
    {
      text: 'Sil',
      style: 'destructive',
      onPress: () => {
        void onConfirm();
      },
    },
  ]);
}

export function confirmAction(
  title: string,
  message: string,
  onConfirm: () => void | Promise<void>,
  confirmLabel = 'Devam'
): void {
  ask(title, message, [
    { text: 'Vazgeç', style: 'cancel' },
    {
      text: confirmLabel,
      style: 'destructive',
      onPress: () => {
        void onConfirm();
      },
    },
  ]);
}
