const SEASONS = [
  { order: 1, label: 'Güz', pattern: /g[üu]z/ },
  { order: 2, label: 'Bahar', pattern: /bahar/ },
  { order: 3, label: 'Yaz', pattern: /yaz/ },
] as const;

type ParsedTerm = { year: number; season: number };

/** Öğretim yılının başladığı yıl ve mevsim (yıllık ya da belirsizse 0). Adında yıl yoksa null. */
function parseTerm(name: string): ParsedTerm | null {
  const text = name.toLocaleLowerCase('tr');
  const years = text.match(/\b(?:19|20)\d{2}\b/g);
  if (!years) return null;
  const season = SEASONS.find((item) => item.pattern.test(text))?.order ?? 0;
  const first = Number(years[0]);
  // "2027 Bahar" 2026-2027 öğretim yılının baharıdır.
  const startsBefore = years.length === 1 && season >= 2;
  return { year: startsBefore ? first - 1 : first, season };
}

const yearRange = (year: number) => `${year}-${year + 1}`;

/** Yıl * 10 + mevsim (yıllık 0, güz 1, bahar 2, yaz 3). Adında yıl yoksa null. */
export function termPosition(name: string): number | null {
  const parsed = parseTerm(name);
  return parsed && parsed.year * 10 + parsed.season;
}

/** Eylül–ocak güz, şubat–haziran bahar, temmuz–ağustos yaz. */
export function suggestTermName(now: Date): string {
  const month = now.getMonth() + 1;
  const year = month >= 9 ? now.getFullYear() : now.getFullYear() - 1;
  const season = month >= 9 || month === 1 ? 'Güz' : month <= 6 ? 'Bahar' : 'Yaz';
  return `${yearRange(year)} ${season}`;
}

/** Güzden bahara; bahar ve yazdan sonraki güze; yıllıktan sonraki yıla. Anlaşılmazsa içinde bulunulan dönem. */
export function nextTermName(name: string, now: Date): string {
  const parsed = parseTerm(name);
  if (!parsed) return suggestTermName(now);
  if (parsed.season === 1) return `${yearRange(parsed.year)} Bahar`;
  const next = yearRange(parsed.year + 1);
  if (parsed.season >= 2) return `${next} Güz`;
  return name.toLocaleLowerCase('tr').includes('yıllık') ? `${next} Yıllık` : next;
}
