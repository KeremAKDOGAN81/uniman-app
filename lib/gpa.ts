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

/** Sınırı olan harfler; FF bunların hiçbirine yetmeyen nottur. */
export const SCALE_LETTERS = LETTER_GRADES.slice(0, -1);

/** SCALE_LETTERS sırasıyla her harfin en düşük puanı; okulda olmayan harf null. */
export type ScaleLimits = (number | null)[];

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
    limits: [90, 85, 80, 75, 70, 65, 60, 50],
  },
  {
    id: 'strict',
    label: 'Sıkı',
    limits: [93, 88, 83, 78, 73, 68, 63, 53],
  },
  {
    id: 'lenient',
    label: 'Esnek',
    limits: [87, 82, 77, 72, 67, 62, 57, 47],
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

/** "AA en az 90, CC en az 70, DD en az 60"; okulda olmayan harf atlanır. */
export function scaleHint(limits: ScaleLimits): string {
  return (['AA', 'CC', 'DD'] as const)
    .flatMap((letter) => {
      const limit = limits[SCALE_LETTERS.indexOf(letter)];
      return limit === null ? [] : [`${letter} en az ${limit}`];
    })
    .join(', ');
}

/** Formda yazılan sınırlar. Boş alan o harfin okulda olmadığını söyler. */
export function readScale(texts: string[]): { limits: ScaleLimits } | { error: string } {
  const limits: ScaleLimits = [];
  let above = { letter: 'AA', limit: Infinity };
  for (const [index, letter] of SCALE_LETTERS.entries()) {
    const text = texts[index].trim();
    if (!text) {
      if (index === 0) return { error: 'AA için en düşük puanı yaz.' };
      limits.push(null);
      continue;
    }
    const limit = parseScore(text);
    if (limit === null) return { error: `${letter} için 0 ile 100 arasında bir puan yaz.` };
    if (limit >= above.limit) return { error: `${letter} sınırı, ${above.letter} sınırından düşük olmalı.` };
    limits.push(limit);
    above = { letter, limit };
  }
  return { limits };
}

export function isLetterGrade(value: string): value is LetterGrade {
  return (LETTER_GRADES as readonly string[]).includes(value);
}

export function pointsFromLetter(letter: LetterGrade): number {
  return POINTS[letter];
}

export function letterFromScore(score: number, limits: ScaleLimits): LetterGrade {
  return SCALE_LETTERS.find((_, index) => score >= (limits[index] ?? Infinity)) ?? 'FF';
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
  const index = LETTER_GRADES.indexOf(letter);
  const lowest = letter === 'FF' ? 0 : limits[index];
  if (lowest === null) return scoreEstimate(letter, scaleLimits('yok', null));
  const above = limits.slice(0, index).flatMap((limit) => limit ?? []).pop();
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
