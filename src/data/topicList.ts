import { booksFor, type Book, type Grade, type Lang, type Text3, type TopicEntry } from './types';
import { TOPICS } from './topics';
import { ruOf } from '@/i18n/ruContent';
import { uzLatin, uzLatinDeep } from '@/lib/uzLatin';
import { normalize } from './resources';

/** Book of a curriculum topic: its track, except the Karakalpakstan topic, which has its own textbook. */
const bookOf = (id: string, track: string): Book => (id.includes('karakalpakstan') ? 'karakalpakstan' : (track as Book));

/** The shipped topic lists (every language filled explicitly, Russian from the content dictionary). */
export function builtinTopics(): TopicEntry[] {
  return uzLatinDeep(builtinTopicsOld());
}

/** Shipped lists exactly as first published (old Uzbek spelling) — used to recognise untouched saved copies. */
function builtinTopicsOld(): TopicEntry[] {
  const pos = new Map<string, number>();
  return TOPICS.map((t) => {
    const book = bookOf(t.id, t.track);
    const k = `${t.grade}|${book}`;
    const position = pos.get(k) ?? 0; pos.set(k, position + 1);
    return {
      id: t.id, grade: t.grade, book, position, builtin: true,
      title: { uz: t.title.uz, kaa: t.title.kaa, ru: ruOf(t.title) },
      description: { uz: t.summary.uz, kaa: t.summary.kaa, ru: ruOf(t.summary) },
    };
  });
}

/** Text in the active language; falls back (uz → kaa → ru) only for display, never when saving. */
export function pick(v: Text3 | undefined, lang: Lang): string {
  if (!v) return '';
  return v[lang]?.trim() || v.uz?.trim() || v.kaa?.trim() || v.ru?.trim() || '';
}
export const missingLangs = (v: Text3): Lang[] => (['kaa', 'uz', 'ru'] as Lang[]).filter((l) => !v[l]?.trim());

export const sortTopics = (list: TopicEntry[]) => [...list].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
export const topicsOf = (list: TopicEntry[], grade: Grade, book?: Book) => sortTopics(list.filter((t) => t.grade === grade && (!book || t.book === book)));

/** Validate imported / remote topic lists. */
export function validTopics(data: unknown): TopicEntry[] | null {
  if (!Array.isArray(data)) return null;
  const s = (v: unknown) => (typeof v === 'string' ? v.slice(0, 400) : '');
  const t3 = (v: unknown): Text3 => { const o = (v ?? {}) as Record<string, unknown>; return { uz: s(o.uz), kaa: s(o.kaa), ru: s(o.ru) }; };
  const out: TopicEntry[] = [];
  for (const x of data) {
    const o = (x ?? {}) as Record<string, unknown>;
    const grade = Number(o.grade) as Grade;
    const book = o.book as Book;
    if (typeof o.id !== 'string' || !(grade >= 5 && grade <= 11) || !booksFor(grade).includes(book)) continue;
    out.push({ id: o.id.slice(0, 80), grade, book, position: Number(o.position) || 0, title: t3(o.title), description: t3(o.description), ...(Number(o.bookPage) >= 1 ? { bookPage: Math.min(9999, Math.floor(Number(o.bookPage))) } : {}), ...(o.builtin ? { builtin: true } : {}), ...(o.updatedAt ? { updatedAt: Number(o.updatedAt) } : {}) });
  }
  return out;
}

/**
 * Saved built-in topics whose Uzbek text is still the originally shipped one (any spelling) get the
 * updated-alphabet text; anything an admin changed stays as written. Returns the list and the changed rows.
 */
export function upgradeTopicsUz(list: TopicEntry[]): { list: TopicEntry[]; changed: TopicEntry[] } {
  const old = new Map(builtinTopicsOld().map((t) => [t.id, t]));
  const changed: TopicEntry[] = [];
  const out = list.map((t) => {
    const o = t.builtin ? old.get(t.id) : undefined;
    if (!o) return t;
    // still the shipped text (in any spelling: old, or an earlier conversion) → shipped text in the current alphabet
    const same = (a: string, b: string) => a === b || normalize(a) === normalize(b);
    const title = same(t.title.uz, o.title.uz) ? { ...t.title, uz: uzLatin(o.title.uz) } : t.title;
    const description = same(t.description.uz, o.description.uz) ? { ...t.description, uz: uzLatin(o.description.uz) } : t.description;
    if (title.uz === t.title.uz && description.uz === t.description.uz) return t;
    const next = { ...t, title, description };
    changed.push(next);
    return next;
  });
  return { list: changed.length ? out : list, changed };
}
