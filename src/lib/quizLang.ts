import type { L, MCQ } from '@/data/types';
import { ruText } from '@/i18n/ruContent';
import type { Lng } from './quizImport';

/**
 * Text of a test in exactly one language — never another language's text instead.
 * Russian also accepts the built-in dictionary translation of the Uzbek text.
 */
export function shownText(v: L | undefined, lang: Lng): string {
  if (!v) return '';
  if (lang === 'ru') return v.ru?.trim() || (v.uz ? ruText(v.uz)?.trim() ?? '' : '');
  return (v[lang] ?? '').trim();
}
/** the question and at least two options exist in `lang` */
export const mcqHas = (q: MCQ, lang: Lng) => !!shownText(q.q, lang) && q.options.filter((o) => shownText(o, lang)).length >= 2;

/**
 * Which language a test is shown in: the reader's language when the test has it, else the
 * material's own language, else the first language with questions. The whole test is then
 * shown in that one language, so texts of two languages are never mixed.
 */
export function quizLang(mcq: MCQ[], ui: Lng, own?: string): Lng {
  const mine: Lng[] = own === 'uz' || own === 'kaa' || own === 'ru' ? [own] : [];
  const order: Lng[] = [ui, ...mine, 'uz', 'kaa', 'ru'];
  return order.find((l) => mcq.some((q) => mcqHas(q, l))) ?? ui;
}
