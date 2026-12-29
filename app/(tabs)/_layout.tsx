import { Tabs } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';

import { CapsuleTabBar } from '@/components/CapsuleTabBar';
import { useColors } from '@/components/ui';

export default function TabLayout() {
  const c = useColors();
  const reduced = useReducedMotion();

  return (
    <Tabs
      tabBar={(props) => <CapsuleTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        // Yeni sekme, çubuktaki yönünden hafifçe kayarak gelir.
        animation: reduced ? 'none' : 'shift',
        sceneStyle: { backgroundColor: c.bg },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Ana' }} />
      <Tabs.Screen name="schedule" options={{ title: 'Program' }} />
      <Tabs.Screen name="calculator" options={{ title: 'Hesap' }} />
      <Tabs.Screen name="notes" options={{ title: 'Notlar' }} />
      <Tabs.Screen name="track" options={{ title: 'Takip' }} />
    </Tabs>
  );
}
