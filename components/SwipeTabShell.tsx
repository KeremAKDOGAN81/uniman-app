import type { ReactNode } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EduBackdrop } from '@/components/EduBackdrop';
import { useColors } from '@/components/ui';
import type { SwipeTabKey } from '@/constants/swipeTabs';

/** Screen chrome for tab pages — navigation lives in the bottom InkTabBar. */
export function SwipeTabShell({ tab: _tab, children }: { tab: SwipeTabKey; children: ReactNode }) {
  const c = useColors();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top']}>
      <EduBackdrop />
      <View style={{ flex: 1 }}>{children}</View>
    </SafeAreaView>
  );
}
