import { parseScore } from '@/lib/parseNumber';
import { LETTER_GRADES, type Course, type LetterGrade } from '@/lib/types';

const POINTS: Record<LetterGrade, number> = {
  AA: 4.0,
  BA: 3.5,
  BB: 3.0,
  CB: 2.5,
  CC: 2.0,
  DC: 1.5,
  DD: 1.0,
  FD: 0.5,
  FF: 0.0,
};

type ScaleLetter = Exclude<LetterGrade, 'FF'>;

/** Sınırı olan harfler; FF bunların hiçbirine yetmeyen nottur. */
export const SCALE_LETTERS = LETTER_GRADES.filter((letter): letter is ScaleLetter => letter !== 'FF');

/** Her harfin en düşük puanı; okulda olmayan harf null. Bu haliyle kayda ve yedeğe girer. */
export type ScaleLimits = Record<ScaleLetter, number | null>;

/** `own`: kullanıcının kendi okulu için girdiği sınırlar. */
export type LetterScaleId = 'yok' | 'strict' | 'lenient' | 'own';

export const LETTER_SCALE_PRESETS: {
  id: LetterScaleId;
  label: string;
  limits: ScaleLimits;
}[] = [
  {
    id: 'yok',
    label: 'YÖK tipik',
    limits: { AA: 90, BA: 85, BB: 80, CB: 75, CC: 70, DC: 65, DD: 60, FD: 50 },
  },
  {
    id: 'strict',
    label: 'Sıkı',
    limits: { AA: 93, BA: 88, BB: 83, CB: 78, CC: 73, DC: 68, DD: 63, FD: 53 },
  },
  {
    id: 'lenient',
    label: 'Esnek',
    limits: { AA: 87, BA: 82, BB: 77, CB: 72, CC: 67, DC: 62, DD: 57, FD: 47 },
  },
];

export function isLetterScaleId(value: string): value is LetterScaleId {
  return value === 'own' || LETTER_SCALE_PRESETS.some((preset) => preset.id === value);
}

/** Seçili sınırlar. Kendi sınırları henüz girilmediyse ilk hazır seçenek. */
export function scaleLimits(id: LetterScaleId, ownScale: ScaleLimits | null): ScaleLimits {
  if (id === 'own' && ownScale) return ownScale;
  return (LETTER_SCALE_PRESETS.find((preset) => preset.id === id) ?? LETTER_SCALE_PRESETS[0]).limits;
}

/** Seçili sınırların cümle içindeki adı: "Sıkı" ya da "okulunun". */
export function scaleName(id: LetterScaleId, ownScale: ScaleLimits | null): string {
  if (id === 'own' && ownScale) return 'okulunun';
  return (LETTER_SCALE_PRESETS.find((preset) => preset.id === id) ?? LETTER_SCALE_PRESETS[0]).label;
}

/** Bu sınırlarla birebir aynı olan seçenek: hazırlardan biri ya da kullanıcının kendi okulu; yoksa null. */
export function matchingScale(limits: ScaleLimits, ownScale: ScaleLimits | null): LetterScaleId | null {
  const isSame = (other: ScaleLimits) => SCALE_LETTERS.every((letter) => other[letter] === limits[letter]);
  const preset = LETTER_SCALE_PRESETS.find((item) => isSame(item.limits));
  return preset?.id ?? (ownScale && isSame(ownScale) ? 'own' : null);
}

/** "AA en az 90, CC en az 70, DD en az 60"; okulda olmayan harf atlanır. */
export function scaleHint(limits: ScaleLimits): string {
  return (['AA', 'CC', 'DD'] as const)
    .flatMap((letter) => (limits[letter] === null ? [] : [`${letter} en az ${limits[letter]}`]))
    .join(', ');
}

/** Formda SCALE_LETTERS sırasıyla yazılan sınırlar. Boş alan o harfin okulda olmadığını söyler. */
export function readScale(texts: string[]): { limits: ScaleLimits } | { error: string } {
  const read: [ScaleLetter, number | null][] = [];
  let above = { letter: 'AA', limit: Infinity };
  for (const [index, letter] of SCALE_LETTERS.entries()) {
    const text = texts[index].trim();
    if (!text) {
      if (index === 0) return { error: 'AA için en düşük puanı yaz.' };
      read.push([letter, null]);
      continue;
    }
    const limit = parseScore(text);
    if (limit === null) return { error: `${letter} için 0 ile 100 arasında bir puan yaz.` };
    if (limit >= above.limit) return { error: `${letter} sınırı, ${above.letter} sınırından düşük olmalı.` };
    read.push([letter, limit]);
    above = { letter, limit };
  }
  return { limits: Object.fromEntries(read) as ScaleLimits };
}

export function isLetterGrade(value: string): value is LetterGrade {
  return (LETTER_GRADES as readonly string[]).includes(value);
}

export function pointsFromLetter(letter: LetterGrade): number {
  return POINTS[letter];
}

export function letterFromScore(score: number, limits: ScaleLimits): LetterGrade {
  return SCALE_LETTERS.find((letter) => score >= (limits[letter] ?? Infinity)) ?? 'FF';
}

/** AKTS ağırlıklı ortalama. Notu ya da AKTS'si olmayan ders sayılmaz; sayılacak ders yoksa null. */
function weightedAverage<T extends Pick<Course, 'credits' | 'letter'>>(
  courses: T[],
  value: (letter: LetterGrade, course: T) => number
): number | null {
  let credits = 0;
  let total = 0;
  for (const course of courses) {
    if (!course.letter || !course.credits) continue;
    credits += course.credits;
    total += course.credits * value(course.letter, course);
  }
  return credits === 0 ? null : total / credits;
}

export function computeGpa4(courses: Pick<Course, 'credits' | 'letter'>[]): number | null {
  return weightedAverage(courses, (letter) => POINTS[letter]);
}

/** Harfin aralığının ortası: sınırı 80, üstündeki harfin sınırı 85 ise 82. Okulda olmayan harfte tipik sınırlar kullanılır. */
export function scoreEstimate(letter: LetterGrade, limits: ScaleLimits): number {
  const lowest = letter === 'FF' ? 0 : limits[letter];
  if (lowest === null) return scoreEstimate(letter, scaleLimits('yok', null));
  const better = SCALE_LETTERS.slice(0, LETTER_GRADES.indexOf(letter));
  const above = better.flatMap((other) => limits[other] ?? []).pop();
  return Math.round((lowest + (above === undefined ? 100 : above - 1)) / 2);
}

/** 100'lük notu yazılmayan ders, harfinin aralığının ortasıyla sayılır. */
export function computeGpa100(
  courses: Pick<Course, 'credits' | 'letter' | 'score100'>[],
  limits: ScaleLimits
): number | null {
  return weightedAverage(courses, (letter, course) => course.score100 ?? scoreEstimate(letter, limits));
}

/** Yarımlar yukarı yuvarlanır, okullardaki gibi: 2,925 → 2,93. `toFixed` küsurat hatası yüzünden 2,92 verir. */
export function roundTo(value: number, digits: number): number {
  const scale = 10 ** digits;
  return Math.round(value * scale + 1e-6) / scale;
}

export function formatGpa(value: number, digits = 2): string {
  return roundTo(value, digits).toFixed(digits);
}
