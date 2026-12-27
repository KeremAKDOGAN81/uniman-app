import { useCallback, useEffect, useRef } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { SoftButton, useColors } from '@/components/ui';
import { type } from '@/constants/typography';
import { answer, quietAnswer, useAsk, type Answer, type Question } from '@/lib/ask';
import { settle } from '@/lib/motion';

/** `ask` ile sorulan soruyu gösterir. */
export function AskHost() {
  const question = useAsk((state) => state.queue[0]);
  return question ? <AskWindow key={question.id} question={question} /> : null;
}

function AskWindow({ question }: { question: Question }) {
  const c = useColors();
  const progress = useSharedValue(0);
  const picked = useRef<Answer | null>(null);
  // Tek bir olumlu cevap varsa dolu düğme odur; birden çoksa hiçbiri öne çıkmaz.
  const plain = question.answers.filter((item) => !item.style);
  const main = plain.length === 1 ? plain[0] : null;

  useEffect(() => {
    progress.value = withTiming(1, { ...settle, duration: 240 });
  }, [progress]);

  const finish = useCallback(() => {
    if (picked.current) answer(question.id, picked.current);
  }, [question.id]);

  const pick = (item: Answer | null) => {
    if (!item || picked.current) return;
    picked.current = item;
    progress.value = withTiming(0, { ...settle, duration: 150 }, () => scheduleOnRN(finish));
  };

  const backdrop = useAnimatedStyle(() => ({ opacity: progress.value * 0.45 }));
  const panel = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * 14 }],
  }));

  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => pick(quietAnswer(question))}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }, backdrop]}>
        <Pressable
          accessible={false}
          style={{ flex: 1 }}
          onPress={() => pick(quietAnswer(question))}
        />
      </Animated.View>
      <View pointerEvents="box-none" style={styles.center}>
        <Animated.View accessibilityViewIsModal style={[styles.panel, { backgroundColor: c.sheet }, panel]}>
          <Text accessibilityRole="header" style={[type.item, { color: c.text }]}>
            {question.title}
          </Text>
          <Text style={[type.body, { color: c.muted, marginTop: 6 }]}>{question.message}</Text>
          <View style={styles.answers}>
            {question.answers.map((item) => (
              <SoftButton
                key={item.text}
                label={item.text}
                danger={item.style === 'destructive'}
                filled={item === main}
                onPress={() => pick(item)}
              />
            ))}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  panel: { width: '100%', maxWidth: 420, borderRadius: 24, padding: 22 },
  answers: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8, marginTop: 20 },
});
