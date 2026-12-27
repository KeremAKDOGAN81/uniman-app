export function parseMissedDates(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return [
      ...new Set(
        raw.filter((item): item is string => typeof item === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item))
      ),
    ].sort((a, b) => b.localeCompare(a));
  }
  if (typeof raw !== 'string' || !raw.trim()) return [];
  try {
    return parseMissedDates(JSON.parse(raw));
  } catch {
    return [];
  }
}

/** Kalan devamsızlık hakkı; hak girilmediyse limit null. */
export function absenceStatus(limit: number | null, used: number): string {
  if (limit === null) return 'Hak girilmedi';
  const left = limit - used;
  if (left > 0) return `${left} hak kaldı`;
  return left === 0 ? 'Hakkın doldu' : `Hakkını ${-left} aştın`;
}
