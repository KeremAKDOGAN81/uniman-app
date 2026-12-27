/** Kalan devamsızlık hakkı; hak girilmediyse limit null. */
export function absenceStatus(limit: number | null, used: number): string {
  if (limit === null) return 'Hak girilmedi';
  const left = limit - used;
  if (left > 0) return `${left} hak kaldı`;
  return left === 0 ? 'Hakkın doldu' : `Hakkını ${-left} aştın`;
}
