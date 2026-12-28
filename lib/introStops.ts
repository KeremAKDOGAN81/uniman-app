/** Tanıtımda çizginin yeri: gidilen durak ve yoldayken en son varılmış olan. */
export type IntroPosition = { stop: number; left: number | null };

export const firstStop: IntroPosition = { stop: 0, left: null };

/** Çizgi durağa doğru yola çıkar; durak ancak `arriveAt` ile açılır. */
export function headFor(at: IntroPosition, stop: number): IntroPosition {
  if (stop === at.stop) return at;
  return { stop, left: at.left ?? at.stop };
}

/** Çizginin vardığı durak artık gidilen durak değilse haber geç kalmıştır. */
export function arriveAt(at: IntroPosition, stop: number): IntroPosition {
  return at.left === null || stop !== at.stop ? at : { stop, left: null };
}

export function isOpen(at: IntroPosition, stop: number) {
  return at.left === null && stop === at.stop;
}

/** Çizginin geçtiği duraklar; ilerideki durak varılınca yanar. */
export function isLit(at: IntroPosition, stop: number) {
  return stop <= Math.min(at.stop, at.left ?? at.stop);
}
