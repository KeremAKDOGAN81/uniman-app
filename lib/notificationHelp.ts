import { Linking } from 'react-native';

import { ask } from '@/lib/ask';
import { channelName, ensureNotificationPermission, showTestNotification } from '@/lib/notifications';
import { useToast } from '@/lib/toast';
import { useAppStore } from '@/store/useAppStore';

function askToTurnOn(): void {
  ask('Bildirimler kapalı', 'Hatırlatma alabilmek için telefon ayarlarından UniMan bildirimlerini aç.', [
    { text: 'Şimdi değil', style: 'cancel' },
    { text: 'Ayarları aç', onPress: () => void Linking.openSettings() },
  ]);
}

/** Kullanıcının telefondan kapattığı tür varsa adını söyler ve `true` döner. */
function tellMuted(title: string): boolean {
  const muted = useAppStore.getState().mutedChannels.map(channelName);
  if (muted.length === 0) return false;
  ask(title, `Telefonda kapattıkların gelmez: ${muted.join(', ')}. Telefon ayarlarında UniMan bildirimlerinden açabilirsin.`, [
    { text: 'Kapat', style: 'cancel' },
    { text: 'Ayarları aç', onPress: () => void Linking.openSettings() },
  ]);
  return true;
}

export async function checkPermission(): Promise<void> {
  if (!(await ensureNotificationPermission())) return askToTurnOn();
  await useAppStore.getState().refreshOnFocus();
  if (!tellMuted('Bazı bildirimler kapalı')) useToast.getState().show('Bildirimler açık');
}

export async function sendTest(): Promise<void> {
  try {
    if ((await showTestNotification()) === 'off') return askToTurnOn();
    // İzin şimdi verildiyse hatırlatmalar da kurulur.
    await useAppStore.getState().refreshOnFocus();
    if (!tellMuted('Deneme bildirimi gönderildi')) useToast.getState().show('Deneme bildirimi gönderildi');
  } catch (error) {
    console.warn('Deneme bildirimi gönderilemedi', error);
    ask('Deneme bildirimi gönderilemedi', 'Telefonu yeniden başlatıp bir daha dene.');
  }
}

/** Yalnızca Android: pil tasarrufu kurulu bildirimleri geciktirebilir ya da hiç göstermeyebilir. Ayarın adı telefona göre değişir. */
export function explainMissingNotifications(): void {
  if (tellMuted('Bazı bildirimler kapalı')) return;
  ask(
    'Bildirim gelmiyor mu?',
    "Önce deneme bildirimi gönder. O geliyor ama hatırlatmalar gelmiyorsa telefon, pil tasarrufu için UniMan'ı durduruyor olabilir.\n\n" +
      'Telefonun ayarlarında UniMan sayfasını aç. Pil bölümünde "Kısıtlanmamış" ya da "Kısıtlama yok" seç. "Otomatik başlatma" izni varsa onu da aç.',
    [
      { text: 'Kapat', style: 'cancel' },
      { text: 'Ayarları aç', onPress: () => void Linking.openSettings() },
    ]
  );
}
