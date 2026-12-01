import dict from './content.ru.json';
import type { L } from '@/data/types';
import { uzLatin } from '@/lib/uzLatin';

const RU = dict as Record<string, string>;
/** the same dictionary keyed by the Uzbek text in the updated alphabet (built on first use) */
let RU_NEW: Record<string, string> | null = null;
const lookup = (uz: string): string | undefined => {
  if (RU[uz] !== undefined) return RU[uz];
  RU_NEW ??= Object.fromEntries(Object.entries(RU).map(([k, v]) => [uzLatin(k), v]));
  return RU_NEW[uz];
};

/** Russian for a piece of built-in content (looked up by its Uzbek text). */
export function ruText(uz: string): string | undefined {
  return lookup(uz);
}
/** Best Russian rendering of a multilingual value (explicit → dictionary → Uzbek). */
export function ruOf(v: L): string {
  return v.ru?.trim() || lookup(v.uz) || v.uz;
}
/** Russian for a string, used when composing generated text from content parts. */
export const R = (uz: string) => lookup(uz) ?? uz;
