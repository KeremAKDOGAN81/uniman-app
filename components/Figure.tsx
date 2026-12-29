import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { PAGE_PADDING, useColors } from '@/components/ui';
import { type } from '@/constants/typography';
import { formatGpa } from '@/lib/gpa';
import { glide } from '@/lib/motion';

/** İlk açılışta değerin bu kadarından başlar; basamak sayısı çoğu zaman değişmediği için yazı kaymaz. */
const HEAD_START = 0.6;

/** Değer değişince rakam eskisinden yenisine işaretle aynı sürede sayar. */
function useCounting(value: number): number {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(reduced ? value : value * HEAD_START);
  const current = useRef(shown);

  useEffect(() => {
    const from = current.current;
    if (from === value) return;
    let frame = 0;
    const start = performance.now();
    const step = () => {
      const t = reduced ? 1 : Math.min(1, (performance.now() - start) / glide.duration);
      const eased = t * t * (3 - 2 * t);
      current.current = t === 1 ? value : from + (value - from) * eased;
      setShown(current.current);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);

  return shown;
}

/** Sayfanın tek büyük rakamı ve yanında ne olduğu. */
export function Figure({
  value,
  digits = 0,
  color,
  title,
  details,
}: {
  value: number;
  digits?: number;
  color?: string;
  title: string;
  details: string[];
}) {
  const c = useColors();
  const shown = useCounting(value);
  return (
    <View
      accessible
      accessibilityLabel={`${formatGpa(value, digits)}, ${title}, ${details.join(', ')}`}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
        paddingHorizontal: PAGE_PADDING,
        paddingBottom: 26,
      }}>
      <Text maxFontSizeMultiplier={1.1} style={[type.figure, { color: color ?? c.accent }]}>
        {formatGpa(shown, digits)}
      </Text>
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={[type.smallStrong, { color: c.text }]}>{title}</Text>
        {details.map((detail) => (
          <Text key={detail} style={[type.small, { color: c.muted }]}>
            {detail}
          </Text>
        ))}
      </View>
    </View>
  );
}
