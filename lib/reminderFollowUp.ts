import { Linking } from 'react-native';

import { ask } from '@/lib/ask';
import { requestExactTime } from '@/lib/notifications';
import { useToast } from '@/lib/toast';
import { useAppStore } from '@/store/useAppStore';

/** Hatırlatmalı bir kayıttan sonra: bildirimler kapalıysa bunu söyler, açıksa tam saat iznini bir kez sorar. */
export async function followUpReminder(notified: boolean): Promise<void> {
  if (!notified) {
    ask('Kaydedildi, bildirim gelmeyecek', 'Telefonda UniMan için bildirimler kapalı.', [
      { text: 'Tamam', style: 'cancel' },
      { text: 'Ayarları aç', onPress: () => void Linking.openSettings() },
    ]);
    return;
  }
  if (await useAppStore.getState().claimExactTimeQuestion()) {
    ask(
      'Bildirimler tam saatinde gelsin mi?',
      "İzin vermezsen Android bir saate kadar geciktirebilir. Sonra Ayarlar'dan da açabilirsin.",
      [
        { text: 'Şimdi değil', style: 'cancel' },
        { text: 'İzin ver', onPress: () => void openExactTime() },
      ]
    );
  }
}

/** Telefonun tam saat izni sayfasını açar; dönünce bildirimler izne göre yeniden kurulur. */
export async function openExactTime(): Promise<void> {
  try {
    const granted = await requestExactTime();
    await useAppStore.getState().refreshOnFocus();
    useToast.getState().show(granted ? 'Bildirimler tam saatinde gelecek' : 'Bildirimler gecikebilir', granted ? 'success' : 'info');
  } catch (error) {
    // Bazı telefonlarda bu sayfa yok; uygulamanın genel ayarları açılır.
    console.warn('Tam saat izni sayfası açılamadı', error);
    void Linking.openSettings();
  }
}
