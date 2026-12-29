import { Linking } from 'react-native';

import { ask } from '@/lib/ask';
import { channelName, requestExactTime } from '@/lib/notifications';
import { useToast } from '@/lib/toast';
import { useAppStore, type SavedNotifications } from '@/store/useAppStore';

const HOUR = 60;

/**
 * Art arda eklenen derslerde yine bakılsın mı? İlk hatırlatmada ve bir saatin altına ilk inişte.
 * `last`: en son bakılan dersin hatırlatma dakikası, hiç bakılmadıysa 0.
 */
export function followUpDue(last: number, minutes: number): boolean {
  return minutes > 0 && (last === 0 || (minutes < HOUR && last >= HOUR));
}

/**
 * Hatırlatmalı bir kayıttan sonra: bildirim gelmeyecekse nedenini söyler, gelecekse tam saat iznini sorar.
 * İzin bir kez, bir saatten kısa hatırlatma ilk seçildiğinde bir kez daha sorulur.
 * `minutes`: dersten kaç dakika önce haber verileceği.
 */
export async function followUpReminder(notifications: SavedNotifications, minutes?: number): Promise<void> {
  if (notifications === 'failed') {
    ask('Bazı bildirimler kurulamadı', 'Kaydın duruyor. UniMan bir sonraki açılışında yeniden dener.');
    return;
  }
  if (notifications !== 'ok') {
    const what = notifications === 'off' ? 'UniMan için bildirimler' : `"${channelName(notifications)}" bildirimleri`;
    ask('Kaydedildi, bildirim gelmeyecek', `Telefonda ${what} kapalı.`, [
      { text: 'Tamam', style: 'cancel' },
      { text: 'Ayarları aç', onPress: () => void Linking.openSettings() },
    ]);
    return;
  }
  const short = minutes !== undefined && minutes < HOUR;
  if (await useAppStore.getState().claimExactTimeQuestion(short)) {
    const late = short
      ? `İzin vermezsen Android bildirimi geciktirebilir, ${minutes} dakikalık hatırlatma ders başladıktan sonra gelebilir.`
      : 'İzin vermezsen Android bildirimleri geciktirebilir.';
    ask(
      'Bildirimler tam saatinde gelsin mi?',
      `${late} Sonra Ayarlar'dan da açabilirsin.`,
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
