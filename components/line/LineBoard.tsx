import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewInstance, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useFocusEffect } from 'expo-router';
import { scheduleOnRN } from 'react-native-worklets';

import { PAGE_PADDING, useColors } from '@/components/ui';
import { type } from '@/constants/typography';
import { glide, recolor, ripple, rowEnter, rowExit, rowLayout, settle, usePlay, type RowDirection } from '@/lib/motion';

const LINE_X = 79;
export const CONTENT_X = 100;
/** Çizgi, satırın ilk yazı satırının ortasından geçer. */
const LINE_TOP = 11;
/** İşaret bundan uzağa giderse durunca halkası açılır; dakika başı ilerlerken açılmaz. */
const LONG_WAY = 24;
/** İşaretin yazısı bu kadar yakındaki satırın sol yazısını gizler. */
const LABEL_ROOM = 19;

/** İki satır arasındaki yer (`to` + `ratio`) ya da satır başından uzaklık (`offset`). */
export type LineMarker = { from: string; to?: string; ratio?: number; offset?: number; label?: string };

type Row = { y: number; labelled: boolean };
type Board = {
  covered: string | null;
  setRow: (id: string, row: Row) => void;
  removeRow: (id: string) => void;
};

const BoardContext = createContext<Board | null>(null);

// İşaretin ekrandaki son yeri; sekme değişince yeni sekmenin işareti buradan yola çıkar.
let lastScreenY: number | null = null;

export function LineBoard({
  marker,
  fill,
  arrived,
  onArrive,
  children,
  style,
}: {
  marker?: LineMarker | null;
  /** Dolu kısım: `from` satırından işarete ya da işaretten `to` satırına kadar. */
  fill?: { from: string } | { to: string };
  /** İşaret durunca durduğu satırı alır; varışla başlayan hareket bunu izlerse hiç beklemez. */
  arrived?: SharedValue<string | null>;
  /** İşaret durunca, durduğu satırla çağrılır; yolda başka yere yönelirse çağrılmaz. */
  onArrive?: (id: string) => void;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const boardRef = useRef<ViewInstance>(null);
  const rows = useRef(new Map<string, Row>());
  const latest = useRef({ marker, fill, onArrive });
  const boardTop = useRef<number | null>(null);
  const arriving = useRef(true);
  /** İşaretin gittiği ya da durduğu yer. */
  const aim = useRef<{ id: string; target: number } | null>(null);
  const frame = useRef<number | null>(null);
  const [covered, setCovered] = useState<string | null>(null);
  const y = useSharedValue(0);
  const edge = useSharedValue(0);
  const shown = useSharedValue(0);
  const ring = useSharedValue(1);

  const place = useCallback(() => {
    const { marker: m, fill: f, onArrive: arrive } = latest.current;
    const from = m ? rows.current.get(m.from) : undefined;
    const to = m?.to ? rows.current.get(m.to) : from;
    if (!m || !from || !to) {
      if (!m) {
        aim.current = null;
        shown.value = withTiming(0, settle);
        setCovered(null);
      }
      return;
    }
    const target = LINE_TOP + from.y + (to.y - from.y) * (m.ratio ?? 0) + (m.offset ?? 0);
    const edgeRow = f ? rows.current.get('from' in f ? f.from : f.to) : undefined;
    const edgeY = edgeRow ? LINE_TOP + edgeRow.y : target;

    let near: string | null = null;
    if (m.label) {
      for (const [id, row] of rows.current) {
        if (row.labelled && Math.abs(LINE_TOP + row.y - target) < LABEL_ROOM) near = id;
      }
    }
    setCovered(near);

    const id = m.from;
    const slide = (start: number) => {
      const far = Math.abs(target - start) > LONG_WAY;
      return withTiming(target, glide, (finished) => {
        if (!finished) return;
        if (far) {
          ring.value = 0;
          ring.value = withTiming(1, ripple);
        }
        if (arrived) arrived.value = id;
        if (arrive) scheduleOnRN(arrive, id);
      });
    };

    const last = aim.current;
    aim.current = { id, target };
    // Yarım kalan yol, yeni yola çıkmadan bitmiş olabilir.
    if (arrived && last && last.id !== id) arrived.value = null;
    if (!arriving.current) {
      // Yer değişmediyse yeniden yola çıkmaz; yoksa her çizimde bir daha varmış sayılır.
      if (last?.id !== id || last.target !== target) y.value = slide(y.value);
      edge.value = withTiming(edgeY, glide);
      shown.value = withTiming(1, settle);
      if (boardTop.current !== null) lastScreenY = boardTop.current + target;
      return;
    }
    boardRef.current?.measureInWindow((_x, top) => {
      arriving.current = false;
      boardTop.current = top;
      edge.value = edgeY;
      const start = lastScreenY === null ? target : lastScreenY - top;
      y.value = start;
      y.value = slide(start);
      shown.value = lastScreenY === null ? withTiming(1, settle) : 1;
      lastScreenY = top + target;
    });
  }, [arrived, edge, ring, shown, y]);

  const schedule = useCallback(() => {
    if (frame.current !== null) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      place();
    });
  }, [place]);

  useEffect(() => {
    latest.current = { marker, fill, onArrive };
    schedule();
  });

  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
    },
    []
  );

  useFocusEffect(
    useCallback(() => {
      arriving.current = true;
      schedule();
    }, [schedule])
  );

  const setRow = useCallback(
    (id: string, row: Row) => {
      rows.current.set(id, row);
      schedule();
    },
    [schedule]
  );
  const removeRow = useCallback((id: string) => {
    rows.current.delete(id);
  }, []);
  const board = useMemo<Board>(() => ({ covered, setRow, removeRow }), [covered, setRow, removeRow]);

  const fillsDown = Boolean(fill && 'from' in fill);
  const markerStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value }, { scale: shown.value }],
  }));
  const ringStyle = useAnimatedStyle(() => ({
    opacity: 0.32 * (1 - ring.value),
    transform: [{ scale: 1 + 1.5 * ring.value }],
  }));
  const fillStyle = useAnimatedStyle(() => ({
    opacity: shown.value,
    top: fillsDown ? edge.value : y.value,
    height: Math.max(0, fillsDown ? y.value - edge.value : edge.value - y.value),
  }));

  return (
    <View ref={boardRef} collapsable={false} style={style}>
      <BoardContext.Provider value={board}>{children}</BoardContext.Provider>
      {fill ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.bar, { backgroundColor: c.accent }, fillStyle]}
        />
      ) : null}
      <Animated.View pointerEvents="none" style={[styles.marker, markerStyle]}>
        <Animated.View style={[styles.ripple, { backgroundColor: c.accent }, ringStyle]} />
        <View style={[styles.markerRing, { borderColor: c.accent, backgroundColor: c.bg }]}>
          <View style={[styles.markerDot, { backgroundColor: c.accent }]} />
        </View>
        {marker?.label ? (
          <Text maxFontSizeMultiplier={1.15} style={[styles.markerLabel, type.timeStrong, { color: c.accent }]}>
            {marker.label}
          </Text>
        ) : null}
      </Animated.View>
    </View>
  );
}

export function LineRow({
  id,
  left,
  leftNote,
  height = 0,
  segment = 0,
  node,
  tick,
  line = true,
  index = 0,
  direction,
  children,
}: {
  id: string;
  left?: string;
  /** Sol yazının yanındaki soluk ek; not cetvelinde harfin katsayısı. */
  leftNote?: string;
  /** Satırın en az yüksekliği. */
  height?: number;
  /** Dersin çizgideki uzunluğu. */
  segment?: number;
  node?: 'open' | 'filled';
  tick?: boolean;
  /** Çizgi bu satırdan aşağı devam ediyor mu? */
  line?: boolean;
  index?: number;
  direction?: RowDirection;
  children?: ReactNode;
}) {
  const c = useColors();
  const board = useContext(BoardContext);
  const play = usePlay();
  const labelled = Boolean(left);
  const removeRow = board?.removeRow;

  // Satır silinince işaret onu artık hesaba katmaz.
  useEffect(() => () => removeRow?.(id), [id, removeRow]);

  return (
    <Animated.View
      layout={play(rowLayout)}
      entering={play(rowEnter(index, direction))}
      exiting={play(rowExit)}
      onLayout={(event) => board?.setRow(id, { y: event.nativeEvent.layout.y, labelled })}
      style={[styles.row, { minHeight: height }]}>
      {line ? <View style={[styles.line, { backgroundColor: c.line }]} /> : null}
      {segment > 0 ? (
        <View style={[styles.bar, { top: LINE_TOP, height: segment, backgroundColor: c.segment }]} />
      ) : null}
      {tick ? <View style={[styles.tick, { backgroundColor: c.muted }]} /> : null}
      {node ? (
        <Animated.View
          style={[
            styles.node,
            play(recolor),
            node === 'filled'
              ? { backgroundColor: c.accent, borderColor: c.accent }
              : { backgroundColor: c.bg, borderColor: c.muted },
          ]}
        />
      ) : null}
      {left ? (
        <Text
          maxFontSizeMultiplier={1.15}
          numberOfLines={1}
          style={[
            styles.left,
            leftNote ? type.timeStrong : type.time,
            { color: leftNote ? c.text : c.muted, opacity: board?.covered === id ? 0 : 1 },
          ]}>
          {left}
          {leftNote ? <Text style={[type.time, { color: c.muted, fontSize: 13 }]}>{`  ${leftNote}`}</Text> : null}
        </Text>
      ) : null}
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { paddingLeft: CONTENT_X, paddingRight: PAGE_PADDING },
  left: { position: 'absolute', left: PAGE_PADDING, top: LINE_TOP - 10, width: 54 },
  line: { position: 'absolute', left: LINE_X - 1, width: 2, top: LINE_TOP, bottom: -LINE_TOP },
  bar: { position: 'absolute', left: LINE_X - 3, width: 6, borderRadius: 3 },
  tick: { position: 'absolute', left: LINE_X - 6, width: 12, height: 2, top: LINE_TOP - 1 },
  node: {
    position: 'absolute',
    left: LINE_X - 5.5,
    top: LINE_TOP - 5.5,
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
  },
  marker: { position: 'absolute', left: LINE_X - 11, top: -11, width: 22, height: 22 },
  ripple: { position: 'absolute', width: 22, height: 22, borderRadius: 11 },
  markerRing: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markerDot: { width: 10, height: 10, borderRadius: 5 },
  markerLabel: { position: 'absolute', right: 27, top: 1, width: 48, textAlign: 'right' },
});
