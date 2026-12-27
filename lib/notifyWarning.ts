import { Linking } from 'react-native';

import { ask } from '@/lib/ask';

/** Kayıt duruyor ama telefon bildirime izin vermiyor. */
export function warnNotificationsOff(): void {
  ask('Kaydedildi, bildirim gelmeyecek', 'Telefonda UniMan için bildirimler kapalı.', [
    { text: 'Tamam', style: 'cancel' },
    { text: 'Ayarları aç', onPress: () => void Linking.openSettings() },
  ]);
}
