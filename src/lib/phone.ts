/* Uzbek phone numbers: stored as +998XXXXXXXXX, shown and typed as +998 XX XXX XX XX. */

/** The 9 digits after +998 (whatever the user typed: spaces, dashes, with or without the 998 / 8 prefix). */
export function phoneDigits(input: string): string {
  let d = input.replace(/\D/g, '');
  if (d.startsWith('998')) d = d.slice(3);
  else if (d.length === 10 && d.startsWith('8')) d = d.slice(1);
  return d.slice(0, 9);
}

/** "+998 90 123 45 67" (partial while typing). */
export function formatPhone(input: string): string {
  const d = phoneDigits(input);
  if (!d) return '';
  const parts = [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean);
  return `+998 ${parts.join(' ')}`;
}

/** Stored value, '' for an empty field, or null when the number is incomplete / not Uzbek. */
export function normalizePhone(input: string): string | null {
  if (!input.replace(/[\s+()-]/g, '')) return '';
  const raw = input.replace(/\D/g, '');
  // 9 digits (90 123 45 67), 12 with the country code (998…) or the old 10-digit 8… form — nothing else
  const ok = raw.length === 9 || (raw.length === 12 && raw.startsWith('998')) || (raw.length === 10 && raw.startsWith('8'));
  return ok ? `+998${phoneDigits(raw)}` : null;
}
