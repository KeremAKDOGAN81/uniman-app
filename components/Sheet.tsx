import { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { SheetFooterContext, SheetFormContext, type SheetForm } from '@/components/sheetForm';
import { PAGE_PADDING, PrimaryButton, RoundButton, SoftButton, useColors } from '@/components/ui';
import { type } from '@/constants/typography';
import { useKeyboardVisible } from '@/hooks/useKeyboardVisible';
import { ask } from '@/lib/ask';
import { settle } from '@/lib/motion';
import { createSheetTurns } from '@/lib/sheetTurns';

export type SheetHandle<T> = {
  open: boolean;
  /** Sayfanın hangi kayıt için açıldığı; kapanırken ekranda kalır. */
  value: T | null;
  /** Her açılışta artar; formun boş ya da yeni kayıtla başlaması için anahtar olur. */
  turn: number;
  show: (value?: T | null) => void;
  /** `after`, sayfa ekrandan kalkınca çalışır. */
  close: (after?: () => void) => void;
  /** Kullanıcı kaydetmeden çıkıyor; değiştirdiği bir şey varsa önce sorulur. */
  leave: () => void;
  form: SheetForm;
  onClosed: () => void;
};

export function useSheet<T = never>(): SheetHandle<T> {
  const [state, setState] = useState<{ open: boolean; value: T | null; turn: number }>({
    open: false,
    value: null,
    turn: 0,
  });
  const [turns] = useState(createSheetTurns);
  const show = useCallback(
    (value: T | null = null) => {
      const turn = turns.open();
      setState({ open: true, value, turn });
    },
    [turns]
  );
  const { turn } = state;
  // Form kendi açılışının `close`unu tutar; kaydı geç biterse sonradan açılan formu kapatmaz.
  const close = useCallback(
    (after?: () => void) => {
      if (turns.close(turn, after)) setState((last) => ({ ...last, open: false }));
    },
    [turns, turn]
  );
  const leave = useCallback(() => {
    if (turns.isSaving()) return;
    if (!turns.isEdited()) {
      close();
      return;
    }
    ask('Kaydetmeden kapatılsın mı?', 'Bu formdaki değişiklikler silinir.', [
      { text: 'Forma dön', style: 'cancel' },
      { text: 'Kapat', style: 'destructive', onPress: () => close() },
    ]);
  }, [close, turns]);
  return { ...state, show, close, leave, form: turns, onClosed: turns.closed };
}

/** Alttan açılan sayfa. Bütün formlar burada durur. */
export function Sheet<T>({
  sheet,
  title,
  children,
}: {
  sheet: SheetHandle<T>;
  title: string;
  children: ReactNode;
}) {
  const { open, turn, leave, form, onClosed } = sheet;
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [mounted, setMounted] = useState(open);
  const [footer, setFooter] = useState<ReactNode>(null);
  const typing = useKeyboardVisible();
  const heights = useRef({ shown: 0, whole: 0 });
  const [overflows, setOverflows] = useState(false);
  const progress = useSharedValue(0);

  if (open && !mounted) setMounted(true);

  const measure = (part: Partial<typeof heights.current>) => {
    Object.assign(heights.current, part);
    setOverflows(heights.current.whole > heights.current.shown + 1);
  };

  const finish = useCallback(() => {
    setMounted(false);
    onClosed();
  }, [onClosed]);
  // Yazarken geri tuşu ya da boşluğa dokunma önce klavyeyi indirir.
  const back = useCallback(() => {
    if (Keyboard.isVisible()) Keyboard.dismiss();
    else leave();
  }, [leave]);

  useEffect(() => {
    if (!mounted) return;
    if (open) {
      progress.value = withTiming(1, settle);
      return;
    }
    progress.value = withTiming(0, { ...settle, duration: 220 }, (finished) => {
      if (finished) scheduleOnRN(finish);
    });
  }, [finish, mounted, open, progress]);

  const backdrop = useAnimatedStyle(() => ({ opacity: progress.value * 0.45 }));
  const panel = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - progress.value) * height }] }));

  if (!mounted) return null;

  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={back}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }, backdrop]}>
        <Pressable accessibilityLabel="Kapat" style={{ flex: 1 }} onPress={back} />
      </Animated.View>
      <KeyboardAvoidingView behavior="padding" pointerEvents="box-none" style={[styles.bottom, { paddingTop: insets.top + 12 }]}>
        <Animated.View
          accessibilityViewIsModal
          // Kapanırken basılan düğme kaydı ikinci kez eklemesin.
          pointerEvents={open ? 'auto' : 'none'}
          style={[styles.panel, { backgroundColor: c.sheet }, panel]}>
          <View style={styles.head}>
            <Text accessibilityRole="header" style={[type.sheetTitle, { color: c.text, flex: 1 }]}>
              {title}
            </Text>
            <RoundButton icon="close" label="Kapat" onPress={leave} />
          </View>
          <ScrollView
            key={turn}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            onLayout={({ nativeEvent }) => measure({ shown: nativeEvent.layout.height })}
            onContentSizeChange={(_, whole) => measure({ whole })}
            style={{ flexGrow: 0, flexShrink: 1 }}
            contentContainerStyle={{
              gap: 18,
              paddingHorizontal: PAGE_PADDING,
              paddingBottom: footer ? 8 : insets.bottom + 20,
            }}>
            <SheetFormContext.Provider value={form}>
              <SheetFooterContext.Provider value={setFooter}>{children}</SheetFooterContext.Provider>
            </SheetFormContext.Provider>
          </ScrollView>
          {footer ? (
            <View
              style={[
                styles.footer,
                // Çizgi, formun düğmenin altında sürdüğünü söyler.
                { borderColor: overflows ? c.line : 'transparent', paddingBottom: typing ? 10 : insets.bottom + 20 },
              ]}>
              {footer}
            </View>
          ) : null}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Kaydı tek seferde bir kez çalıştırır; sürerken gelen ikinci basış sayılmaz. */
export function useSaving(): (save: () => Promise<void>) => void {
  const saving = useRef(false);
  const { whileSaving, isSaving } = useContext(SheetFormContext);
  return useCallback(
    (save) => {
      // Bir soruya "evet" denince başlayan kayıt da sayılır.
      if (saving.current || isSaving()) return;
      saving.current = true;
      void whileSaving(save).finally(() => {
        saving.current = false;
      });
    },
    [whileSaving, isSaving]
  );
}

type SaveAction = { label: string; onSave: () => Promise<void> };

/** Formun kaydet düğmesi; sayfanın altında sabit durur. `second`, yanındaki sade düğmedir. */
export function SaveButton({ label, onSave, second }: SaveAction & { second?: SaveAction }) {
  const run = useSaving();
  const place = useContext(SheetFooterContext);
  const buttons = (
    <View style={styles.saves}>
      {second ? <SoftButton label={second.label} onPress={() => run(second.onSave)} /> : null}
      <View style={{ flexGrow: 1 }}>
        <PrimaryButton label={label} onPress={() => run(onSave)} />
      </View>
    </View>
  );

  // Düğme formun son yazılanlarını kaydetsin diye her çizimde yenilenir.
  useLayoutEffect(() => place?.(buttons));
  useLayoutEffect(() => () => place?.(null), [place]);

  return place ? null : buttons;
}

const styles = StyleSheet.create({
  bottom: { flex: 1, justifyContent: 'flex-end' },
  panel: { borderTopLeftRadius: 26, borderTopRightRadius: 26, overflow: 'hidden', flexShrink: 1 },
  footer: { paddingHorizontal: PAGE_PADDING, paddingTop: 10, borderTopWidth: 1 },
  saves: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: PAGE_PADDING,
    paddingRight: 10,
    paddingTop: 14,
    paddingBottom: 10,
  },
});
