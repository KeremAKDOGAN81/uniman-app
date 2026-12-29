import { Pressable, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { barSpace } from '@/components/CapsuleTabBar';
import { useColors } from '@/components/ui';
import { type } from '@/constants/typography';
import { usePlay } from '@/lib/motion';
import { useToast } from '@/lib/toast';

/** Sekme çubuğunun üstünde kısa süre duran bilgi. */
export function ToastHost() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const play = usePlay();
  const message = useToast((state) => state.message);
  const hide = useToast((state) => state.hide);

  if (!message) return null;

  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', left: 20, right: 20, bottom: barSpace(insets.bottom) + 14, alignItems: 'center' }}>
      <Animated.View
        key={message}
        entering={play(FadeInDown.duration(260))}
        exiting={play(FadeOutDown.duration(180))}>
        <Pressable
          onPress={hide}
          accessibilityRole="alert"
          accessibilityLabel={message}
          style={{ backgroundColor: c.text, borderRadius: 14, paddingVertical: 13, paddingHorizontal: 18 }}>
          <Text style={[type.smallStrong, { color: c.bg, textAlign: 'center' }]}>{message}</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}
