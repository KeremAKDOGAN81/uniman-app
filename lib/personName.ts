/**
 * Light cleanup for person names.
 * Must keep combining marks (\p{M}) so Android IME can compose ğ, ş, ı, etc.
 * Prefer not calling this on every keystroke — only on save — otherwise
 * composition can collapse to plain "g".
 */
export function sanitizePersonName(value: string): string {
  return value.replace(/[^\p{L}\p{M}\s'\-’]/gu, '').replace(/\s+/g, ' ').trim();
}
