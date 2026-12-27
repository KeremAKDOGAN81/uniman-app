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

const MIDPOINT_100: Record<LetterGrade, number> = {
  AA: 95,
  BA: 87,
  BB: 82,
  CB: 77,
  CC: 72,
  DC: 67,
  DD: 62,
  FD: 55,
  FF: 25,
};

/** AA eşiğinden FF’ye doğru azalan alt sınırlar (9 değer). */
export type LetterScaleId = 'yok' | 'strict' | 'lenient';

export const LETTER_SCALE_PRESETS: {
  id: LetterScaleId;
  label: string;
  hint: string;
  thresholds: number[];
}[] = [
  {
    id: 'yok',
    label: 'YÖK tipik',
    hint: 'AA en az 90, CC en az 70, DD en az 60',
    thresholds: [90, 85, 80, 75, 70, 65, 60, 50],
  },
  {
    id: 'strict',
    label: 'Sıkı',
    hint: 'AA en az 93, CC en az 73, DD en az 63',
    thresholds: [93, 88, 83, 78, 73, 68, 63, 53],
  },
  {
    id: 'lenient',
    label: 'Esnek',
    hint: 'AA en az 87, CC en az 67, DD en az 57',
    thresholds: [87, 82, 77, 72, 67, 62, 57, 47],
  },
];

export function isLetterScaleId(value: string): value is LetterScaleId {
  return LETTER_SCALE_PRESETS.some((preset) => preset.id === value);
}

export function isLetterGrade(value: string): value is LetterGrade {
  return (LETTER_GRADES as readonly string[]).includes(value);
}

export function pointsFromLetter(letter: LetterGrade): number {
  return POINTS[letter];
}

export function letterFromScore(score: number, scaleId: LetterScaleId = 'yok'): LetterGrade {
  const clamped = Math.min(100, Math.max(0, score));
  const preset = LETTER_SCALE_PRESETS.find((item) => item.id === scaleId) ?? LETTER_SCALE_PRESETS[0];
  const [aa, ba, bb, cb, cc, dc, dd, fd] = preset.thresholds;
  if (clamped >= aa) return 'AA';
  if (clamped >= ba) return 'BA';
  if (clamped >= bb) return 'BB';
  if (clamped >= cb) return 'CB';
  if (clamped >= cc) return 'CC';
  if (clamped >= dc) return 'DC';
  if (clamped >= dd) return 'DD';
  if (clamped >= fd) return 'FD';
  return 'FF';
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

export function computeGpa100(courses: Pick<Course, 'credits' | 'letter' | 'score100'>[]): number | null {
  return weightedAverage(courses, (letter, course) => course.score100 ?? MIDPOINT_100[letter]);
}

export function formatGpa(value: number, digits = 2): string {
  return value.toFixed(digits);
}
