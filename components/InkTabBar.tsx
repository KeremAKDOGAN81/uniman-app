import { useEffect, useMemo } from 'react';
import { LayoutChangeEvent, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useColors } from '@/components/ui';
import { type } from '@/constants/typography';
import { hapticSelect } from '@/lib/haptics';
import { motionSpring } from '@/lib/motion';

type TabRoute = { key: string; name: string; params?: object };
type InkTabBarProps = {
  state: { index: number; routes: TabRoute[] };
  descriptors: Record<string, { options: { tabBarAccessibilityLabel?: string } }>;
  navigation: {
    emit: (event: { type: string; target: string; canPreventDefault: boolean }) => { defaultPrevented: boolean };
    navigate: (name: string, params?: object) => void;
  };
};

const TAB_META: Record<
  string,
  { label: string; icon: keyof typeof Ionicons.glyphMap; iconActive: keyof typeof Ionicons.glyphMap }
> = {
  index: { label: 'Ana', icon: 'home-outline', iconActive: 'home' },
  schedule: { label: 'Program', icon: 'calendar-outline', iconActive: 'calendar' },
  calculator: { label: 'Hesap', icon: 'calculator-outline', iconActive: 'calculator' },
  notes: { label: 'Notlar', icon: 'document-text-outline', iconActive: 'document-text' },
  track: { label: 'Takip', icon: 'checkmark-circle-outline', iconActive: 'checkmark-circle' },
};

const INDICATOR_WIDTH = 28;

export function InkTabBar({ state, descriptors, navigation }: InkTabBarProps) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, 8);
  const visibleRoutes = useMemo(
    () => state.routes.filter((route) => Boolean(TAB_META[route.name])),
    [state.routes]
  );
  const focusedVisibleIndex = Math.max(
    0,
    visibleRoutes.findIndex((route) => route.key === state.routes[state.index]?.key)
  );

  const tabWidth = useSharedValue(0);
  const indicatorX = useSharedValue(0);

  const moveIndicator = (index: number, width: number) => {
    if (width <= 0) return;
    indicatorX.value = withSpring(index * width + (width - INDICATOR_WIDTH) / 2, motionSpring.tab);
  };

  useEffect(() => {
    moveIndicator(focusedVisibleIndex, tabWidth.value);
  }, [focusedVisibleIndex]);

  const onBarLayout = (event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width / Math.max(visibleRoutes.length, 1);
    tabWidth.value = width;
    indicatorX.value = focusedVisibleIndex * width + (width - INDICATOR_WIDTH) / 2;
  };

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: indicatorX.value }],
    width: INDICATOR_WIDTH,
  }));

  return (
    <View
      style={{
        backgroundColor: c.tabBar,
        borderTopWidth: 1,
        borderTopColor: c.line,
        paddingTop: 10,
        paddingBottom: bottom,
        paddingHorizontal: 8,
      }}>
      <View style={{ flexDirection: 'row', position: 'relative' }} onLayout={onBarLayout}>
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              top: -10,
              left: 0,
              height: 2,
              borderRadius: 2,
              backgroundColor: c.accent,
            },
            indicatorStyle,
          ]}
        />
        {visibleRoutes.map((route) => {
          const meta = TAB_META[route.name];
          const routeIndex = state.routes.findIndex((item) => item.key === route.key);
          const focused = state.index === routeIndex;
          const { options } = descriptors[route.key];
          const color = focused ? c.accent : c.muted;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) {
              hapticSelect();
              navigation.navigate(route.name, route.params);
            }
          };

          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityState={focused ? { selected: true } : {}}
              accessibilityLabel={options.tabBarAccessibilityLabel ?? meta.label}
              onPress={onPress}
              style={{
                flex: 1,
                alignItems: 'center',
                justifyContent: 'center',
                gap: 3,
                paddingVertical: 4,
              }}>
              <Ionicons name={focused ? meta.iconActive : meta.icon} size={22} color={color} />
              <Text style={{ color, ...type.tab }}>{meta.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
