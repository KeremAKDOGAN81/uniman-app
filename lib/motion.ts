import {
  cubicBezier,
  Easing,
  FadeIn,
  FadeInDown,
  FadeInUp,
  FadeOut,
  LinearTransition,
  useReducedMotion,
  type CSSTransitionProperties,
} from 'react-native-reanimated';

const inOut = Easing.bezier(0.76, 0, 0.24, 1);
const out = Easing.bezier(0.22, 1, 0.36, 1);

/** İşaretin ve satırların yer değiştirmesi; birlikte hareket ettikleri için süreleri aynı. */
export const glide = { duration: 440, easing: inOut };
export const settle = { duration: 320, easing: out };

/** Satırın yer ve boy değişimi. */
export const rowLayout = LinearTransition.duration(glide.duration).easing(inOut);
export const rowExit = FadeOut.duration(130);
/** Satır açılınca altından çıkan işlemler; alttaki satır yer açmadan görünürse yazıların üstüne biniyor. */
export const revealed = FadeInDown.duration(260)
  .delay(190)
  .easing(out)
  .withInitialValues({ opacity: 0, transform: [{ translateY: 10 }] });

/** Listenin yerine gelen yazı; giden satırlar solmadan üstlerine düşmez. */
export const instead = FadeIn.duration(220).delay(130);

/** Tanıtımda varılan durağın başlığı büyürken; başta yavaş, yoksa yazı birden büyümüş görünüyor. */
export const grow = { duration: 560, easing: Easing.bezier(0.45, 0, 0.2, 1) };
/** İşaret uzaktan gelip durunca çevresinde açılan halka. */
export const ripple = { duration: 560, easing: out };
/** Basılan düğmenin çökmesi. */
export const sink = { duration: 130, easing: out };
/** Seçilince renk değiştiren parçalar; `usePlay` ile verilir. */
export const recolor = { transitionProperty: ['backgroundColor', 'borderColor', 'color'], transitionDuration: 200 };
/** Kullanılan hak dolarken; `usePlay` ile verilir. */
export const fillUp = { transitionProperty: ['width', 'backgroundColor'], transitionDuration: 380 };

/** Alt çubukta sekme yer açarken yeşil parça da aynı eğriyle kayar; `usePlay` ile verilir. */
export const spread: CSSTransitionProperties = {
  transitionProperty: ['width', 'transform', 'opacity'],
  transitionDuration: glide.duration,
  transitionTimingFunction: cubicBezier(0.76, 0, 0.24, 1),
};
/** Açılan sekmenin simgesi dolarken; hafifçe taşıp yerine oturur. */
export const iconSwap: CSSTransitionProperties = {
  transitionProperty: ['opacity', 'transform'],
  transitionDuration: 400,
  transitionTimingFunction: cubicBezier(0.34, 1.56, 0.64, 1),
};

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
