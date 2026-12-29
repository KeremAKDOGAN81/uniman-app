import { useEffect } from 'react';
import { StyleSheet, Text, View, type TextLayoutEvent } from 'react-native';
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

/** İlk satırın ortası buradan, yani çizginin durağından geçer. */
const MIDDLE = 11;
/** İki boyun satır yüksekliği ve harf boyu; çizilince ölçülenle değişir. */
const SMALL = { line: type.item.lineHeight!, letter: type.item.fontSize! };
const BIG = { line: type.lead.lineHeight!, letter: type.lead.fontSize! };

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
  // Android büyük yazıda küçük yazıyı daha çok büyütür; oran sabit olsa başlık büyümeden önce küçülürdü.
  const small = useSharedValue(SMALL);
  const big = useSharedValue(BIG);
  const measure = (size: typeof small) => (event: TextLayoutEvent) => {
    const first = event.nativeEvent.lines[0];
    if (first && first.capHeight > 0) size.value = { line: first.height, letter: first.capHeight };
  };

  useAnimatedReaction(
    () => arrived.value === id,
    (now, before) => {
      if (before === null || now === before) return;
      progress.value = withTiming(now ? 1 : 0, now ? grow : settle);
    }
  );

  // Başlığın iki boyu üst üste durur. Büyüyen, küçüğün boyundan başladığı için yer değiştirme görünmez.
  // Yazı sol üst köşesinden büyür; `translateY` ilk satırın ortasını hep aynı yerde tutar.
  const bigStyle = useAnimatedStyle(() => {
    const scale = interpolate(progress.value, [0, 1], [small.value.letter / big.value.letter, 1]);
    return {
      opacity: interpolate(progress.value, [0, 0.25], [0, 1], 'clamp'),
      transform: [{ translateY: MIDDLE - (big.value.line / 2) * scale }, { scale }],
    };
  });
  const smallStyle = useAnimatedStyle(() => {
    const scale = interpolate(progress.value, [0, 1], [1, big.value.letter / small.value.letter]);
    return {
      opacity: interpolate(progress.value, [0.05, 0.3], [1, 0], 'clamp'),
      transform: [{ translateY: MIDDLE - (small.value.line / 2) * scale }, { scale }],
    };
  });
  const text = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.4, 1], [0, 1], 'clamp'),
    transform: [{ translateY: MIDDLE - big.value.line / 2 + 14 * (1 - progress.value) }],
  }));

  return (
    <View style={{ paddingBottom: 12 }}>
      <Press onPress={onPress} accessibilityLabel={title} accessibilityState={{ expanded: open }}>
        <Animated.Text
          onTextLayout={measure(big)}
          style={[type.lead, styles.grow, { color: c.text }, here ? null : styles.over, bigStyle]}>
          {title}
        </Animated.Text>
        <Animated.Text
          onTextLayout={measure(small)}
          style={[type.item, styles.grow, { color: c.muted }, here ? styles.over : null, smallStyle]}>
          {title}
        </Animated.Text>
      </Press>
      {here ? (
        <Animated.View
          exiting={play(rowExit)}
          accessibilityElementsHidden={!open}
          importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
          style={[{ paddingTop: 8, paddingBottom: 12 }, text]}>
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
  over: { position: 'absolute', left: 0, right: 0, top: 0 },
  // Satırın solunda, çizgiyle kenar arasında durur.
  icon: { position: 'absolute', left: 30, top: -1 },
});
