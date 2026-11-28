import dict from './content.ru.json';
import type { L } from '@/data/types';

const RU = dict as Record<string, string>;

/** Russian for a piece of built-in content (looked up by its Uzbek text). */
export function ruText(uz: string): string | undefined {
  return RU[uz];
}
/** Best Russian rendering of a multilingual value (explicit → dictionary → Uzbek). */
export function ruOf(v: L): string {
  return v.ru?.trim() || RU[v.uz] || v.uz;
}
/** Russian for a string, used when composing generated text from content parts. */
export const R = (uz: string) => RU[uz] ?? uz;
