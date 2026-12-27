import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useColors, type IconName } from '@/components/ui';
import { type } from '@/constants/typography';
import { hapticSelect } from '@/lib/haptics';
import { glide } from '@/lib/motion';

type TabRoute = { key: string; name: string; params?: object };
type InkTabBarProps = {
  state: { index: number; routes: TabRoute[] };
  navigation: {
    emit: (event: { type: string; target: string; canPreventDefault: boolean }) => { defaultPrevented: boolean };
    navigate: (name: string, params?: object) => void;
  };
};

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Ana', icon: 'home-outline' },
  schedule: { label: 'Program', icon: 'calendar-outline' },
  calculator: { label: 'Hesap', icon: 'calculator-outline' },
  notes: { label: 'Notlar', icon: 'document-text-outline' },
  track: { label: 'Takip', icon: 'checkmark-circle-outline' },
};

const INDICATOR = 28;

/** Üst çizgisinde seçili sekmenin işareti kayan alt çubuk. */
export function InkTabBar({ state, navigation }: InkTabBarProps) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const x = useSharedValue(-INDICATOR);
  const tab = width / state.routes.length;

  useEffect(() => {
    if (width === 0) return;
    const target = state.index * tab + (tab - INDICATOR) / 2;
    x.value = x.value < 0 ? target : withTiming(target, glide);
  }, [state.index, tab, width, x]);

  const indicator = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View
      accessibilityRole="tablist"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={{
        flexDirection: 'row',
        backgroundColor: c.bg,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: c.line,
        paddingTop: 11,
        paddingBottom: Math.max(insets.bottom, 10),
      }}>
      <Animated.View
        pointerEvents="none"
        style={[
          { position: 'absolute', top: -1, left: 0, width: INDICATOR, height: 4, borderRadius: 2, backgroundColor: c.accent },
          indicator,
        ]}
      />
      {state.routes.map((route, index) => {
        const { label, icon } = TABS[route.name];
        const focused = state.index === index;
        const color = focused ? c.accent : c.muted;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}
            onPress={() => {
              const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (focused || event.defaultPrevented) return;
              hapticSelect();
              navigation.navigate(route.name, route.params);
            }}
            style={{ flex: 1, alignItems: 'center', gap: 3, paddingVertical: 3 }}>
            <Ionicons name={icon} size={23} color={color} />
            <Text maxFontSizeMultiplier={1.2} style={[focused ? type.tabStrong : type.tab, { color }]}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
