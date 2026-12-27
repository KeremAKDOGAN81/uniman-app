import { parseNumber, parseScore } from '@/lib/parseNumber';
import type { FinalPlan } from '@/lib/types';

export type ActivityInput = {
  score: number;
  weight: number;
};

export type FinalCalcOk = {
  ok: true;
  yearPoints: number;
  yearWeight: number;
  finalWeight: number;
  requiredFinal: number;
};

export type FinalCalcErr = {
  ok: false;
  error: string;
};

export function calculateRequiredFinal(input: {
  passing: number;
  midtermScore: number;
  midtermWeight: number;
  extras: ActivityInput[];
}): FinalCalcOk | FinalCalcErr {
  let yearPoints = input.midtermScore * (input.midtermWeight / 100);
  let yearWeight = input.midtermWeight;

  for (const extra of input.extras) {
    yearPoints += extra.score * (extra.weight / 100);
    yearWeight += extra.weight;
  }

  const finalWeight = 100 - yearWeight;
  if (finalWeight <= 0) {
    return { ok: false, error: "Yüzdeler toplamı 100'ü geçemez!" };
  }

  // Küsurat hatası (50,000000001) puanı bir yukarı yuvarlamasın.
  const requiredFinal = Math.ceil(Number(((input.passing - yearPoints) / (finalWeight / 100)).toFixed(6)));
  return {
    ok: true,
    yearPoints,
    yearWeight,
    finalWeight,
    requiredFinal,
  };
}

/**
 * Formdaki satırlar; ilki vize. Eksik satır varsa null.
 * Vizesi olmayan derste vizenin yüzdesi 0 yazılır, notu boş kalabilir.
 */
export function readFinalRows(rows: { score: string; weight: string }[]): ActivityInput[] | null {
  const read = rows.map((row, index) => {
    const weight = parseNumber(row.weight);
    if (index === 0 && weight === 0) return { score: parseScore(row.score) ?? 0, weight };
    const score = parseScore(row.score);
    return score === null || weight === null || weight <= 0 ? null : { score, weight };
  });
  return read.every((row) => row !== null) ? read : null;
}

/** Kayıtlı hesabın sonucu; finale yüzde kalmıyorsa null. */
export function planResult(
  plan: FinalPlan
): { yearPoints: number; requiredFinal: number; finalWeight: number } | null {
  const result = calculateRequiredFinal(plan);
  if (!result.ok) return null;
  const { yearPoints, requiredFinal, finalWeight } = result;
  return { yearPoints: Math.round(yearPoints * 10) / 10, requiredFinal, finalWeight };
}

export function finalMessage(requiredFinal: number): {
  text: string;
  tone: 'critical' | 'hard' | 'ok' | 'easy' | 'passed';
} {
  if (requiredFinal > 100) {
    return {
      tone: 'critical',
      text: `Finalden 100 alsan da yetmiyor, ${requiredFinal} puan gerekiyor.`,
    };
  }
  if (requiredFinal > 75) {
    return {
      tone: 'hard',
      text: `Finalden en az ${requiredFinal} puan alman gerekiyor.`,
    };
  }
  if (requiredFinal > 40) {
    return {
      tone: 'ok',
      text: `Finalden en az ${requiredFinal} puan hedefle.`,
    };
  }
  if (requiredFinal > 0) {
    return {
      tone: 'easy',
      text: `Finalden ${requiredFinal} puan yeterli.`,
    };
  }
  return {
    tone: 'passed',
    text: 'Yıl içi notun geçmeye yetiyor.',
  };
}
