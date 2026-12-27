/** "72,5" ve "72.5" aynı sayıdır; sayı değilse null. */
export function parseNumber(value: string): number | null {
  const text = value.trim().replace(',', '.');
  if (!text) return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

/** 0–100 arası not; boş ya da aralık dışıysa null. */
export function parseScore(value: string): number | null {
  const number = parseNumber(value);
  return number !== null && number >= 0 && number <= 100 ? number : null;
}
