import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { LineRow } from '@/components/line/LineBoard';
import { Press, useColors } from '@/components/ui';
import { type } from '@/constants/typography';
import { liveRow, shortDuration, type DayLine } from '@/lib/dayLine';
import { revealed, usePlay, type RowDirection } from '@/lib/motion';
import type { ScheduleItem } from '@/lib/types';

/** Çok uzun boşluk günü ekrandan taşırmasın. */
const LONGEST_GAP = 120;

/** Satıra dokununca işlemleri altında açan başlık ve alt yazı. */
export function LineItem({
  title,
  detail,
  size = 'item',
  faded,
  struck,
  open,
  onPress,
  children,
}: {
  title: string;
  detail?: ReactNode;
  size?: 'lead' | 'item' | 'small';
  faded?: boolean;
  struck?: boolean;
  open?: boolean;
  onPress?: () => void;
  children?: ReactNode;
}) {
  const c = useColors();
  const play = usePlay();
  const text = (
    <>
      <Text
        style={[
          size === 'lead' ? type.lead : size === 'item' ? type.item : type.itemSmall,
          { color: faded ? c.muted : c.text },
          struck ? { textDecorationLine: 'line-through' } : null,
        ]}>
        {title}
      </Text>
      {detail ? <Text style={[type.small, { color: c.muted }]}>{detail}</Text> : null}
    </>
  );
  return (
    <View style={[styles.item, size === 'lead' ? { marginTop: -6.5 } : null, open ? { paddingBottom: 26 } : null]}>
      {onPress ? (
        <Press onPress={onPress} accessibilityState={{ expanded: Boolean(open) }} style={{ gap: size === 'lead' ? 5 : 1 }}>
          {text}
        </Press>
      ) : (
        <View style={{ gap: size === 'lead' ? 5 : 1 }}>{text}</View>
      )}
      {open && children ? (
        <Animated.View entering={play(revealed)} style={{ gap: 12, paddingTop: 14 }}>
          {children}
        </Animated.View>
      ) : null}
    </View>
  );
}

/** Bir günün dersleri ve aralarındaki boş saatler, sürelerine göre uzunlukta. */
export function DayRows({
  line,
  scale,
  openKey,
  onToggle,
  direction,
  startIndex = 0,
  live,
  children,
}: {
  line: DayLine;
  /** Bir dakikanın çizgideki uzunluğu. */
  scale: number;
  openKey: string | null;
  onToggle: (key: string) => void;
  direction?: RowDirection;
  startIndex?: number;
  /** Şu anki ders büyük yazılır. */
  live?: boolean;
  children: (item: ScheduleItem) => ReactNode;
}) {
  const c = useColors();
  const current = live ? liveRow(line.rows) : null;
  return line.rows.map((row, index) => {
    if (row.kind === 'gap') {
      const height = Math.min(row.minutes, LONGEST_GAP) * scale;
      return (
        <LineRow key={row.key} id={row.key} height={height} index={startIndex + index} direction={direction}>
          {row.minutes >= 30 ? (
            <Text style={[type.time, { color: c.muted, paddingTop: Math.max(0, height / 2 - 10), paddingBottom: 14 }]}>
              {shortDuration(row.minutes)} boş
            </Text>
          ) : null}
        </LineRow>
      );
    }
    const { item, state } = row;
    const big = row.key === current;
    const place = [item.room.trim(), shortDuration(row.minutes)].filter(Boolean).join(', ');
    return (
      <LineRow
        key={row.key}
        id={row.key}
        left={item.startTime}
        segment={row.minutes * scale}
        height={Math.max(row.minutes * scale, big ? 104 : 60)}
        index={startIndex + index}
        direction={direction}>
        <LineItem
          title={item.title}
          size={big ? 'lead' : 'item'}
          faded={live && state === 'past'}
          open={openKey === row.key}
          onPress={() => onToggle(row.key)}
          detail={
            live && state === 'live' ? (
              <>
                <Text style={[type.smallBold, { color: c.accent }]}>{shortDuration(row.minutesLeft)} kaldı</Text>
                {`   ${place}`}
              </>
            ) : (
              place
            )
          }>
          {children(item)}
        </LineItem>
      </LineRow>
    );
  });
}

const styles = StyleSheet.create({
  item: { marginTop: -1, paddingBottom: 12 },
});
