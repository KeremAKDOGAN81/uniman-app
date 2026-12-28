import {
  Easing,
  FadeIn,
  FadeInDown,
  FadeInUp,
  FadeOut,
  LinearTransition,
  useReducedMotion,
} from 'react-native-reanimated';

const inOut = Easing.bezier(0.76, 0, 0.24, 1);
const out = Easing.bezier(0.22, 1, 0.36, 1);

/** İşaretin ve satırların yer değiştirmesi; birlikte hareket ettikleri için süreleri aynı. */
export const glide = { duration: 440, easing: inOut };
export const settle = { duration: 320, easing: out };

/** Satırın yer ve boy değişimi. */
export const rowLayout = LinearTransition.duration(glide.duration).easing(inOut);
export const rowExit = FadeOut.duration(130);
export const revealed = FadeIn.duration(220).delay(140);
/** İşaretin varmasını beklemiş yazı; yeri hazır olduğu için gecikmeden belirir. */
export const revealedOnArrival = FadeIn.duration(220);

const play = <T>(transition: T): T | undefined => transition;
const skip = <T>(_transition: T): T | undefined => undefined;

/**
 * `entering`, `exiting` ve `layout` geçişleri bununla verilir; "hareketi azalt" açıkken hiç
 * verilmez. Atlamayı Reanimated'a bırakınca 4.5'te açılan düğmelere basılamıyor, 4.7'de ekrana
 * giren satır görünmez kalıyor.
 */
export function usePlay() {
  return useReducedMotion() ? skip : play;
}

export type RowDirection = 'down' | 'up';

export function rowEnter(index: number, direction: RowDirection = 'down') {
  const animation = direction === 'down' ? FadeInDown : FadeInUp;
  return animation
    .duration(400)
    .delay(Math.min(index, 8) * 34)
    .easing(out);
}
