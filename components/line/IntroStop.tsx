import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  interpolate,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { Press, useColors, type IconName } from '@/components/ui';
import { type } from '@/constants/typography';
import { grow, rowExit, settle, usePlay } from '@/lib/motion';

/** Kapalı başlığın boyunun açık başlığınkine oranı. */
const RATIO = type.item.fontSize! / type.lead.fontSize!;
/** İki boyda da ilk satırın ortası aynı yerde kalsın diye kayma. */
const DROP = 5;

/**
 * Tanıtım durağı. İşaret varınca başlık yerinde büyür, yazısı altından açılır. Yoldayken (`here`,
 * ama `open` değil) açık hâlin yeri ayrılmıştır; böylece varınca alttaki satırlar kaymaz. Hareket
 * `open` ile değil `arrived` ile başlar: ekranın yeniden çizilmesini beklerse büyüme atlanıyor.
 */
export function IntroStop({
  id,
  arrived,
  title,
  body,
  here,
  open,
  onPress,
}: {
  id: string;
  /** İşaretin durduğu durak; yoldayken null. */
  arrived: SharedValue<string | null>;
  title: string;
  body: string;
  here: boolean;
  open: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  const play = usePlay();
  const progress = useSharedValue(open ? 1 : 0);

  useAnimatedReaction(
    () => arrived.value === id,
    (now, before) => {
      if (before === null || now === before) return;
      progress.value = withTiming(now ? 1 : 0, now ? grow : settle);
    }
  );

  // Başlığın iki boyu üst üste durur. Büyüyen, küçüğün boyundan başladığı için yer değiştirme görünmez.
  const big = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.25], [0, 1], 'clamp'),
    transform: [
      { translateY: DROP * (1 - progress.value) },
      { scale: interpolate(progress.value, [0, 1], [RATIO, 1]) },
    ],
  }));
  const small = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.05, 0.3], [1, 0], 'clamp'),
    transform: [
      { translateY: -DROP * progress.value },
      { scale: interpolate(progress.value, [0, 1], [1, 1 / RATIO]) },
    ],
  }));
  const text = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.4, 1], [0, 1], 'clamp'),
    transform: [{ translateY: 14 * (1 - progress.value) }],
  }));

  return (
    <View style={{ marginTop: here ? -5 : -1, paddingBottom: 12 }}>
      <Press onPress={onPress} accessibilityLabel={title} accessibilityState={{ expanded: open }}>
        <Animated.Text style={[type.lead, styles.grow, { color: c.text }, here ? null : styles.overBig, big]}>
          {title}
        </Animated.Text>
        <Animated.Text style={[type.item, styles.grow, { color: c.muted }, here ? styles.overSmall : null, small]}>
          {title}
        </Animated.Text>
      </Press>
      {here ? (
        <Animated.View
          exiting={play(rowExit)}
          accessibilityElementsHidden={!open}
          importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
          style={[{ paddingTop: 8, paddingBottom: 18 }, text]}>
          <Text style={[type.body, { color: c.muted }]}>{body}</Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

/** Durağın simgesi; çizgi geçince rengi dolar, varınca bir kez kabarır. */
export function IntroIcon({
  id,
  arrived,
  name,
  lit,
}: {
  id: string;
  arrived: SharedValue<string | null>;
  name: IconName;
  lit: boolean;
}) {
  const c = useColors();
  const glow = useSharedValue(lit ? 1 : 0);
  const size = useSharedValue(1);

  useEffect(() => {
    glow.value = withTiming(lit ? 1 : 0, settle);
  }, [glow, lit]);
  useAnimatedReaction(
    () => arrived.value === id,
    (now, before) => {
      if (now && before === false) size.value = withSequence(withTiming(1.22, { duration: 160 }), withTiming(1, settle));
    }
  );

  const swell = useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }));
  const bright = useAnimatedStyle(() => ({ opacity: glow.value }));
  const dull = useAnimatedStyle(() => ({ opacity: 1 - glow.value }));

  return (
    <Animated.View style={[styles.icon, swell]}>
      <Animated.View style={dull}>
        <Ionicons name={name} size={24} color={c.muted} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, bright]}>
        <Ionicons name={name} size={24} color={c.accent} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  grow: { transformOrigin: 'left top' },
  overBig: { position: 'absolute', left: 0, right: 0, top: -4 },
  overSmall: { position: 'absolute', left: 0, right: 0, top: 4 },
  // Satırın solunda, çizgiyle kenar arasında durur.
  icon: { position: 'absolute', left: 30, top: -1 },
});
