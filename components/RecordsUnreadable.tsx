import { useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Empty, PAGE_PADDING, useColors } from '@/components/ui';

const FIRST = 'Hiçbir kaydın değiştirilmedi. Telefonda boş yer kaldığından emin ol, sonra yeniden dene.';
const AGAIN = "Yine okunamadı. Telefonunu yeniden başlat, sonra UniMan'ı aç. Hiçbir kaydın değiştirilmedi.";

/** Kayıtlar okunamayınca açılır; boş bir uygulama, kayıtlar silinmiş gibi görünürdü. */
export function RecordsUnreadable({ onRetry }: { onRetry: () => Promise<void> }) {
  const c = useColors();
  const [tries, setTries] = useState(0);
  const retry = async () => {
    await onRetry();
    setTries((count) => count + 1);
  };

  return (
    <SafeAreaView style={{ flex: 1, justifyContent: 'center', backgroundColor: c.bg }}>
      <View style={{ paddingHorizontal: PAGE_PADDING }}>
        {/* Her denemede yeniden belirir; yoksa düğme bir şey yapmamış gibi görünür. */}
        <Empty
          key={tries}
          title="Kayıtların okunamadı"
          body={tries === 0 ? FIRST : AGAIN}
          action="Yeniden dene"
          onAction={() => void retry()}
        />
      </View>
    </SafeAreaView>
  );
}
