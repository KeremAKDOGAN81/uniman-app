import { View } from 'react-native';
import { useRouter } from 'expo-router';

import { Page } from '@/components/Page';
import { Empty, PAGE_PADDING } from '@/components/ui';

export default function NotFoundScreen() {
  const router = useRouter();
  return (
    <Page header={null}>
      <View style={{ paddingHorizontal: PAGE_PADDING, paddingTop: 60 }}>
        <Empty title="Böyle bir ekran yok" action="Ana sayfaya dön" onAction={() => router.replace('/')} />
      </View>
    </Page>
  );
}
