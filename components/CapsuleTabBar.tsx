import { useContext, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomTabBarHeightCallbackContext, type BottomTabBarProps } from 'expo-router/js-tabs';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useColors, type IconName } from '@/components/ui';
import { type } from '@/constants/typography';
import { hapticSelect } from '@/lib/haptics';
import { iconSwap, spread, usePlay } from '@/lib/motion';

const TABS: Record<string, { label: string; icon: IconName; filled: IconName }> = {
  index: { label: 'Ana', icon: 'home-outline', filled: 'home' },
  schedule: { label: 'Program', icon: 'calendar-outline', filled: 'calendar' },
  calculator: { label: 'Hesap', icon: 'calculator-outline', filled: 'calculator' },
  notes: { label: 'Notlar', icon: 'document-text-outline', filled: 'document-text' },
  track: { label: 'Takip', icon: 'checkmark-circle-outline', filled: 'checkmark-circle' },
};

const HEIGHT = 60;
const SIDE = 14;
const PADDING = 6;
const ICON = 23;
const LABEL_GAP = 6;
/** Açık sekme, adı da yazdığı için ötekilerden bu kadar geniş. */
const OPEN = 2.3;
/** Kapsülün üstünde içeriğin solmaya başladığı yer. */
const FADE = 26;

/** Ekranın altından kapsülün üst kenarına kadar olan yer. */
export function barSpace(bottomInset: number): number {
  return HEIGHT + Math.max(bottomInset, 12) + 4;
}

/** Ekranın üstünde yüzen alt çubuk. Yalnızca açık sekmenin adı yazar, yeşil parça ona kayar. */
export function CapsuleTabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const c = useColors();
  const play = usePlay();
  const space = barSpace(useSafeAreaInsets().bottom);
  const { width } = useWindowDimensions();
  const tellHeight = useContext(BottomTabBarHeightCallbackContext);
  const tab = (width - 2 * (SIDE + PADDING)) / (state.routes.length - 1 + OPEN);

  useEffect(() => tellHeight?.(space), [space, tellHeight]);

  return (
    <View pointerEvents="box-none" style={[styles.place, { height: space + FADE }]}>
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundImage: `linear-gradient(to bottom, ${c.bg}00, ${c.bg} 62%)` }]}
      />
      <View accessibilityRole="tablist" style={[styles.capsule, { backgroundColor: c.bar }]}>
        <Animated.View
          style={[
            styles.pill,
            { backgroundColor: c.accent, width: tab * OPEN, transform: [{ translateX: tab * state.index }] },
            play(spread),
          ]}
        />
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          return (
            <Animated.View key={route.name} style={[{ width: focused ? tab * OPEN : tab }, play(spread)]}>
              <Tab
                name={route.name}
                focused={focused}
                onPress={() => {
                  const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                  if (focused || event.defaultPrevented) return;
                  hapticSelect();
                  navigateToTab(route.key);
                }}
              />
            </Animated.View>
          );
        })}
      </View>
    </View>
  );
}

function Tab({ name, focused, onPress }: { name: string; focused: boolean; onPress: () => void }) {
  const c = useColors();
  const play = usePlay();
  const [labelWidth, setLabelWidth] = useState(0);
  const { label, icon, filled } = TABS[name];
  const shown = { opacity: 1, transform: [{ scale: 1 }] };
  const hidden = { opacity: 0, transform: [{ scale: 0.5 }] };
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.tab, { opacity: pressed && !focused ? 0.6 : 1 }]}>
      <View style={{ width: ICON, height: ICON }}>
        <Animated.View style={[styles.icon, { opacity: focused ? 0 : 1 }, play(iconSwap)]}>
          <Ionicons name={icon} size={ICON} color={c.onBar} />
        </Animated.View>
        <Animated.View style={[styles.icon, focused ? shown : hidden, play(iconSwap)]}>
          <Ionicons name={filled} size={ICON} color={c.onAccent} />
        </Animated.View>
      </View>
      <Animated.View
        style={[
          styles.label,
          { width: focused && labelWidth > 0 ? LABEL_GAP + labelWidth : 0, opacity: focused ? 1 : 0 },
          play(spread),
        ]}>
        {/* Yer açılırken yazı daralmasın diye genişliği kendi satırında ölçülür. */}
        <View style={styles.labelLine}>
          <Text
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
            onLayout={(event) => setLabelWidth(Math.ceil(event.nativeEvent.layout.width))}
            style={[type.tab, { color: c.onAccent }]}>
            {label}
          </Text>
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  capsule: {
    position: 'absolute',
    top: FADE,
    left: SIDE,
    right: SIDE,
    height: HEIGHT,
    borderRadius: HEIGHT / 2,
    paddingHorizontal: PADDING,
    flexDirection: 'row',
  },
  pill: { position: 'absolute', top: PADDING, bottom: PADDING, left: PADDING, borderRadius: HEIGHT / 2 - PADDING },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  icon: { position: 'absolute' },
  label: { height: '100%', overflow: 'hidden' },
  labelLine: {
    position: 'absolute',
    left: LABEL_GAP,
    top: 0,
    bottom: 0,
    width: 160,
    flexDirection: 'row',
    alignItems: 'center',
  },
});
