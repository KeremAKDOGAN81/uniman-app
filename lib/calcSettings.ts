import { SCALE_LETTERS, type ScaleLimits } from '@/lib/gpa';

/** Tekrar alınan derste genel ortalamaya giren not: son alınan ya da en yüksek. */
export type RepeatRule = 'last' | 'best';

/** Okula ve öğrenciye göre değişen hesap ayarları. */
export type CalcSettings = {
  /** Kullanıcının girdiği harf notu sınırları; girilmediyse null. */
  ownScale: ScaleLimits | null;
  repeats: RepeatRule;
  /** Uygulamada kaydı olmayan eski derslerin ortalaması. */
  prior: { gpa: number; credits: number } | null;
  /** Hedeflenen genel ortalama. */
  target: number | null;
  /** Devamsızlık hakkı hesabında son kullanılan hafta sayısı ve devam yüzdesi. */
  weeks: number;
  attendance: number;
};

/** Yönetmeliklerde en sık görülenler: son alınan not, 14 hafta, derslerin %70'ine devam. */
export const DEFAULT_CALC: CalcSettings = {
  ownScale: null,
  repeats: 'last',
  prior: null,
  target: null,
  weeks: 14,
  attendance: 70,
};

const isBetween = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && value >= min && value <= max;

export const isGpa = (value: unknown): value is number => isBetween(value, 0, 4);

function isScale(value: unknown): value is ScaleLimits {
  return (
    Array.isArray(value) &&
    value.length === SCALE_LETTERS.length &&
    value.every((limit) => limit === null || isBetween(limit, 0, 100))
  );
}

/** Kayıttan ya da yedekten gelen ayarlar; okunamayan alan varsayılanına döner. */
export function readCalc(value: unknown): CalcSettings {
  const saved = (value && typeof value === 'object' ? value : {}) as Partial<CalcSettings>;
  const { ownScale, repeats, prior, target, weeks, attendance } = saved;
  return {
    ownScale: isScale(ownScale) ? ownScale : DEFAULT_CALC.ownScale,
    repeats: repeats === 'best' ? 'best' : 'last',
    prior: prior && isGpa(prior.gpa) && prior.credits > 0 ? { gpa: prior.gpa, credits: prior.credits } : null,
    target: isGpa(target) ? target : null,
    weeks: isBetween(weeks, 1, 52) ? weeks : DEFAULT_CALC.weeks,
    attendance: isBetween(attendance, 0, 100) ? attendance : DEFAULT_CALC.attendance,
  };
}
