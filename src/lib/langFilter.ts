import type { Lang, Resource } from '@/data/types';
import { mcqHas, shownText } from './quizLang';

/**
 * Is this material shown when the site is in `lang`? Strict, no fallback to another language:
 * - a material with a language (uz / kaa / ru) is shown only in that language;
 * - a material for all languages is shown only where its title exists in that language,
 *   and a test only where it has questions written in that language.
 */
export function visibleIn(r: Resource, lang: Lang): boolean {
  if (r.lang) return r.lang === lang;
  if (!shownText(r.title, lang)) return false;
  if (r.type === 'quiz' && r.quiz && !r.locked) {
    const chrono = (r.quiz.chrono ?? []).filter((e) => shownText(e.text, lang)).length > 1;
    return r.quiz.mcq.some((q) => mcqHas(q, lang)) || chrono;
  }
  return true;
}
