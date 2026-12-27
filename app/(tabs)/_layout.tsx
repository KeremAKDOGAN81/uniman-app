import { Tabs } from 'expo-router';

import { InkTabBar } from '@/components/InkTabBar';
import { useColors } from '@/components/ui';

export default function TabLayout() {
  const c = useColors();

  return (
    <Tabs
      tabBar={(props) => <InkTabBar state={props.state} navigation={props.navigation as never} />}
      screenOptions={{
        headerShown: false,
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
