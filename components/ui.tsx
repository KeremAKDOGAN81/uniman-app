import type { ComponentProps, ReactNode } from 'react';
import { useContext, useEffect, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type LayoutChangeEvent,
  type PressableProps,
  type ScrollViewInstance,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { SheetFormContext } from '@/components/sheetForm';
import { palettes, type ThemeColors } from '@/constants/theme';
import { type } from '@/constants/typography';
import { useTheme } from '@/hooks/useTheme';
import { hapticSelect } from '@/lib/haptics';
import { glide, instead, recolor, sink, usePlay } from '@/lib/motion';

export const PAGE_PADDING = 20;

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function useColors(): ThemeColors {
  return palettes[useTheme()];
}

/** Bütün dokunulabilir parçaların ortak davranışı: titreşim, basınca solma, erişilebilirlik. */
export function Press({
  onPress,
  style,
  children,
  ...props
}: Omit<PressableProps, 'style' | 'onPress' | 'children'> & {
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      onPress={() => {
        hapticSelect();
        onPress();
      }}
      style={({ pressed }) => [style, { opacity: props.disabled ? 0.5 : pressed ? 0.6 : 1 }]}>
      {children}
    </Pressable>
  );
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Basınca çöken düğme. Satırlar `Press` kullanır: uzun listede her satıra ayrı hareket ağır gelir. */
function PushButton({ onPress, style, children, ...props }: ComponentProps<typeof Press>) {
  const pushed = useSharedValue(0);
  const push = useAnimatedStyle(() => ({
    opacity: 1 - 0.25 * pushed.value,
    transform: [{ scale: 1 - 0.05 * pushed.value }],
  }));
  return (
    <View style={props.disabled ? { opacity: 0.5 } : null} onLayout={props.onLayout}>
      <AnimatedPressable
        accessibilityRole="button"
        {...props}
        onLayout={undefined}
        onPressIn={() => {
          pushed.value = withTiming(1, sink);
        }}
        onPressOut={() => {
          pushed.value = withTiming(0, { ...sink, duration: 260 });
        }}
        onPress={() => {
          hapticSelect();
          onPress();
        }}
        style={[style, push]}>
        {children}
      </AnimatedPressable>
    </View>
  );
}

export function PrimaryButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  const c = useColors();
  return (
    <PushButton onPress={onPress} disabled={disabled} style={[styles.primary, { backgroundColor: c.accent }]}>
      <Text style={[type.button, { color: c.onAccent, textAlign: 'center' }]}>{label}</Text>
    </PushButton>
  );
}

/** Satır açılınca çıkan işlemler ve ikinci derecedeki düğmeler. */
export function SoftButton({
  label,
  accessibilityLabel,
  onPress,
  danger,
  filled,
  disabled,
}: {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  danger?: boolean;
  filled?: boolean;
  disabled?: boolean;
}) {
  const c = useColors();
  return (
    <PushButton
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel ?? label}
      style={[styles.soft, { backgroundColor: filled ? c.accent : c.soft }]}>
      <Text style={[type.buttonSmall, { color: filled ? c.onAccent : danger ? c.danger : c.text }]}>{label}</Text>
    </PushButton>
  );
}

export function TextButton({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Press onPress={onPress} hitSlop={8} style={styles.text}>
      <Text style={[type.button, { color: c.accent }]}>{label}</Text>
    </Press>
  );
}

/** Boş ekran: ne olmadığını ve ne yapılacağını söyler, düğmesini verir. */
export function Empty({
  title,
  body,
  action,
  onAction,
}: {
  title: string;
  body?: string;
  action?: string;
  onAction?: () => void;
}) {
  const c = useColors();
  const play = usePlay();
  return (
    <Animated.View entering={play(instead)} style={{ gap: 8, alignItems: 'flex-start' }}>
      <Text accessibilityRole="header" style={[type.lead, { color: c.text }]}>
        {title}
      </Text>
      {body ? <Text style={[type.body, { color: c.muted }]}>{body}</Text> : null}
      {action && onAction ? (
        <View style={{ marginTop: 10 }}>
          <PrimaryButton label={action} onPress={onAction} />
        </View>
      ) : null}
    </Animated.View>
  );
}

export function Actions({ children }: { children: ReactNode }) {
  return <View style={styles.actions}>{children}</View>;
}

export function RoundButton({
  icon,
  label,
  onPress,
  filled,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  filled?: boolean;
}) {
  const c = useColors();
  return (
    <PushButton
      onPress={onPress}
      accessibilityLabel={label}
      style={[styles.round, filled ? { backgroundColor: c.accent } : null]}>
      <Ionicons name={icon} size={filled ? 24 : 23} color={filled ? c.onAccent : c.text} />
    </PushButton>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  disabled,
  onLayout,
  still,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
  disabled?: boolean;
  onLayout?: (event: LayoutChangeEvent) => void;
  /** Çok seçenekli satırda her birine ayrı hareket ağır gelir. */
  still?: boolean;
}) {
  const c = useColors();
  const play = usePlay();
  if (still) {
    return (
      <Press
        onPress={onPress}
        onLayout={onLayout}
        disabled={disabled}
        accessibilityState={{ selected: Boolean(selected), disabled }}
        style={[styles.chip, { backgroundColor: selected ? c.accent : c.soft }]}>
        <Text style={[type.buttonSmall, { color: selected ? c.onAccent : c.text }]}>{label}</Text>
      </Press>
    );
  }
  return (
    <PushButton
      onPress={onPress}
      onLayout={onLayout}
      disabled={disabled}
      accessibilityState={{ selected: Boolean(selected), disabled }}
      style={[styles.chip, play(recolor), { backgroundColor: selected ? c.accent : c.soft }]}>
      <Animated.Text style={[type.buttonSmall, play(recolor), { color: selected ? c.onAccent : c.text }]}>
        {label}
      </Animated.Text>
    </PushButton>
  );
}

/** Bundan uzun satırda seçenekler hareketsizdir; sınav formunun gün şeridinde 60 gün var. */
const MOST_MOVING = 14;

export type Option<K extends string | number> = { key: K; label: string; disabled?: boolean };

/** Yana kayan seçenekler. Seçili olan hep görünür kalır; satır kenara kadar uzanır. */
export function ChipRow<K extends string | number>({
  options,
  value,
  onChange,
  bleedLeft = true,
}: {
  options: readonly Option<K>[];
  value: K | null;
  onChange: (key: K) => void;
  /** Çizginin yanındaki satırlarda sola taşmaz. */
  bleedLeft?: boolean;
}) {
  const scroll = useRef<ScrollViewInstance>(null);
  const revealed = useRef(false);
  const places = useRef(new Map<K, { x: number; width: number }>());
  const view = useRef({ x: 0, width: 0 });
  const scrollNear = (x: number, animated: boolean) => {
    // Android, kodla kaydırınca onScroll'u her zaman göndermiyor.
    view.current.x = Math.max(0, x - 80);
    scroll.current?.scrollTo({ x: view.current.x, animated });
  };

  // Seçim başka bir alandan da değişebilir; yeni seçilen ekran dışındaysa oraya kay.
  useEffect(() => {
    const place = value === null ? undefined : places.current.get(value);
    if (!place) return;
    const { x, width } = view.current;
    if (place.x < x || place.x + place.width > x + width) scrollNear(place.x, true);
  }, [value]);

  return (
    <ScrollView
      ref={scroll}
      horizontal
      scrollEventThrottle={32}
      onScroll={(event) => {
        view.current.x = event.nativeEvent.contentOffset.x;
      }}
      onLayout={(event) => {
        view.current.width = event.nativeEvent.layout.width;
      }}
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={{ marginRight: -PAGE_PADDING, marginLeft: bleedLeft ? -PAGE_PADDING : 0, flexGrow: 0 }}
      contentContainerStyle={{ gap: 8, paddingRight: PAGE_PADDING, paddingLeft: bleedLeft ? PAGE_PADDING : 0 }}>
      {options.map((option) => (
        <Chip
          key={option.key}
          label={option.label}
          disabled={option.disabled}
          still={options.length > MOST_MOVING}
          selected={option.key === value}
          onPress={() => onChange(option.key)}
          onLayout={(event) => {
            const { x, width } = event.nativeEvent.layout;
            places.current.set(option.key, { x, width });
            if (option.key !== value || revealed.current) return;
            revealed.current = true;
            scrollNear(x, false);
          }}
        />
      ))}
    </ScrollView>
  );
}

export function Labelled({ label, children }: { label: string; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={{ gap: 7 }}>
      <Text style={[type.label, { color: c.muted }]}>{label}</Text>
      {children}
    </View>
  );
}

export function Field({ label, style, ...props }: TextInputProps & { label: string }) {
  const c = useColors();
  const { markEdited } = useContext(SheetFormContext);
  const [focused, setFocused] = useState(false);
  return (
    <Labelled label={label}>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.muted}
        selectionColor={c.accent}
        {...props}
        onChangeText={(text) => {
          markEdited();
          props.onChangeText?.(text);
        }}
        onFocus={(event) => {
          setFocused(true);
          props.onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          props.onBlur?.(event);
        }}
        style={[
          styles.input,
          { color: c.text, backgroundColor: c.soft, borderColor: focused ? c.accent : c.soft },
          // Android'de yazı alanına özel yazı tipi verilirse ğ/ş/ı ve klavye önerileri bozuluyor.
          Platform.OS === 'ios' ? { fontFamily: type.body.fontFamily } : null,
          props.multiline ? { minHeight: 120, textAlignVertical: 'top' } : null,
          style,
        ]}
      />
    </Labelled>
  );
}

/** Etiketi olmayan arama alanı; yazı varken temizleme düğmesi çıkar. */
export function SearchField({
  value,
  onChangeText,
  placeholder,
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
}) {
  const c = useColors();
  return (
    <View style={{ justifyContent: 'center' }}>
      <TextInput
        accessibilityLabel={placeholder}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={c.muted}
        selectionColor={c.accent}
        returnKeyType="search"
        style={[styles.input, { color: c.text, backgroundColor: c.soft, borderColor: c.soft, paddingRight: 46 }]}
      />
      {value ? (
        <View style={{ position: 'absolute', right: 2 }}>
          <RoundButton icon="close" label="Aramayı temizle" onPress={() => onChangeText('')} />
        </View>
      ) : null}
    </View>
  );
}

export type StripItem<K extends string> = {
  key: K;
  label: string;
  number?: number;
  /** Dersi olmayan gün. */
  quiet?: boolean;
  accessibilityLabel?: string;
};

/** Altında çizginin kısa bir parçası kayan seçenek şeridi: günler ve sayfa bölümleri. */
export function Strip<K extends string>({
  items,
  value,
  onChange,
}: {
  items: StripItem<K>[];
  value: K;
  onChange: (key: K) => void;
}) {
  const c = useColors();
  const [slots, setSlots] = useState<Partial<Record<K, { x: number; width: number }>>>({});
  const x = useSharedValue(0);
  const width = useSharedValue(0);
  const days = items.some((item) => item.number !== undefined);
  const slot = slots[value];

  useEffect(() => {
    if (!slot) return;
    const inset = days ? Math.max(0, (slot.width - 30) / 2) : 0;
    const first = width.value === 0;
    x.value = first ? slot.x + inset : withTiming(slot.x + inset, glide);
    width.value = first ? slot.width - inset * 2 : withTiming(slot.width - inset * 2, glide);
  }, [days, slot, width, x]);

  const indicator = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }], width: width.value }));

  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: days ? 0 : 22 }}>
      {items.map((item) => {
        const active = item.key === value;
        return (
          <Press
            key={item.key}
            accessibilityRole="tab"
            accessibilityLabel={item.accessibilityLabel ?? item.label}
            accessibilityState={{ selected: active }}
            onPress={() => onChange(item.key)}
            onLayout={(event) => {
              const { x: left, width: wide } = event.nativeEvent.layout;
              setSlots((all) => ({ ...all, [item.key]: { x: left, width: wide } }));
            }}
            style={[styles.strip, days ? { flex: 1, alignItems: 'center' } : null]}>
            <Text
              maxFontSizeMultiplier={1.2}
              style={[
                days ? type.label : type.item,
                { color: active ? c.accent : c.muted, fontSize: days ? 13 : 18 },
              ]}>
              {item.label}
            </Text>
            {item.number !== undefined ? (
              <Text
                maxFontSizeMultiplier={1.2}
                style={[type.item, { color: active ? c.accent : item.quiet ? c.muted : c.text, fontVariant: ['tabular-nums'] }]}>
                {item.number}
              </Text>
            ) : null}
          </Press>
        );
      })}
      <Animated.View pointerEvents="none" style={[styles.indicator, { backgroundColor: c.accent }, indicator]} />
    </View>
  );
}

const styles = StyleSheet.create({
  primary: { borderRadius: 14, paddingVertical: 15, paddingHorizontal: 20 },
  text: { paddingVertical: 10 },
  soft: { borderRadius: 11, paddingVertical: 11, paddingHorizontal: 14 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  chip: { borderRadius: 11, paddingVertical: 10, paddingHorizontal: 13 },
  input: {
    borderRadius: 13,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 16.5,
    includeFontPadding: false,
  },
  strip: { paddingTop: 4, paddingBottom: 10 },
  indicator: { position: 'absolute', left: 0, bottom: 0, height: 4, borderRadius: 2 },
});
