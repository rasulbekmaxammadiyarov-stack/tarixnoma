/*
 * Pure game logic (unit-tested): the turn items every board plays, the deck of a material for a level, and the
 * one-line-per-item quick-entry format of the editor. Nothing here touches React.
 */
import type { ChoiceItem, HistEvent, L, Lang, Resource, Statement, Term } from '@/data/types';
import { META, type Format, type GameMeta, type Level } from '@/data/gameMeta';
import { shuffle } from '@/lib/export';

export interface Pair { a: L; b: L }
/** one turn of a game */
export type Item =
  | { t: 'choice'; q?: L; qKey?: string; options: L[]; answer: number; explain?: L; hints?: L[]; ordered?: boolean; prev?: L; gold?: boolean }
  | { t: 'tf'; q: L; answer: number; explain?: L; gold?: boolean }
  | { t: 'short'; q: L; accept: L[]; answer: number; explain?: L; gold?: boolean }
  | { t: 'match'; pairs: Pair[] }
  | { t: 'columns'; cols: [L, L]; items: { x: L; col: number }[] }
  | { t: 'memory'; pairs: Pair[] }
  | { t: 'flash'; front: L; back: L }
  | { t: 'order'; parts: L[]; labels?: (L | undefined)[]; words?: boolean };

/** the boards answered by picking one option (frame handles buzz / steal) */
export const isSimple = (it: Item): it is Extract<Item, { t: 'choice' | 'tf' | 'short' }> => it.t === 'choice' || it.t === 'tf' || it.t === 'short';

const same = (s: string): L => ({ uz: s, kaa: s, ru: s });
/** text of a content value in the material's language (facts never change with the site language) */
export const textOf = (v: L | undefined, lang?: Lang, fallback: Lang = 'uz') => {
  if (!v) return '';
  const k = lang ?? fallback;
  return (v[k] ?? '') || v[fallback] || v.uz || v.kaa || v.ru || '';
};

/** difficulty of the i-th turn in a mixed game: easy, medium and hard questions take turns */
export const MIX: Level[] = ['medium', 'easy', 'hard'];
export const levelAt = (i: number): Level => MIX[i % MIX.length];

/** split a list into chunks; the size of chunk j is `k(j)`; a last chunk smaller than 2 joins the previous one */
function chunks<X>(list: X[], k: number | ((j: number) => number)): X[][] {
  const out: X[][] = [];
  const size = typeof k === 'number' ? () => k : k;
  for (let i = 0; i < list.length; i += size(out.length)) out.push(list.slice(i, i + size(out.length)));
  if (out.length > 1 && out[out.length - 1].length < 2) { const tail = out.pop()!; out[out.length - 1].push(...tail); }
  return out;
}

/** Easy level: one wrong option of a 4+ option question is taken away (order kept). */
export function easier<X extends { options: L[]; answer: number }>(x: X): X {
  if (x.options.length < 4) return x;
  const wrong = x.options.map((_, i) => i).filter((i) => i !== x.answer);
  const drop = wrong[Math.floor(Math.random() * wrong.length)];
  const keep = x.options.map((_, i) => i).filter((i) => i !== drop);
  return { ...x, options: keep.map((i) => x.options[i]), answer: keep.indexOf(x.answer) };
}

const SIZE: Record<'match' | 'columns' | 'memory' | 'order', Record<Level, number>> = {
  match: { easy: 3, medium: 4, hard: 5 },
  columns: { easy: 4, medium: 6, hard: 8 },
  memory: { easy: 3, medium: 4, hard: 6 },
  order: { easy: 3, medium: 4, hard: 5 },
};

const choiceOf = (x: ChoiceItem, random: boolean): Extract<Item, { t: 'choice' }> => {
  if (x.ordered || !random) return { t: 'choice', q: x.q, options: x.options, answer: x.answer, explain: x.explain, hints: x.hints, ordered: x.ordered };
  const order = shuffle(x.options.map((_, i) => i));
  return { t: 'choice', q: x.q, options: order.map((i) => x.options[i]), answer: order.indexOf(x.answer), explain: x.explain, hints: x.hints };
};
const tfOf = (s: Statement): Item => ({ t: 'tf', q: s.text, answer: s.isTrue ? 0 : 1, explain: s.explain });

/** How many playable lines a material has for its kind. */
export function contentCount(r: Resource, meta: GameMeta): number {
  switch (meta.data) {
    case 'statements': return r.statements?.length ?? 0;
    case 'terms': return r.terms?.length ?? 0;
    case 'events': return meta.format === 'years' ? new Set((r.events ?? []).map((e) => e.year)).size : (r.events?.length ?? 0);
    case 'mixed': return (r.statements?.length ?? 0) + (r.rounds ?? []).filter((x) => x.options.length >= 2).length;
    default: return (r.rounds ?? []).filter((x) => x.options.length >= (meta.format === 'short' ? 1 : 2)).length;
  }
}

/**
 * The turns of a game in a fresh random order (unless the kind keeps its order).
 * 'mixed' (default): easy, medium and hard turns are mixed in one game; points never depend on it.
 */
export function buildDeck(r: Resource, level: Level | 'mixed' = 'mixed', random = true, lang?: Lang): Item[] {
  const meta = r.game ? META[r.game] : undefined;
  if (!meta) return [];
  const mix = <X,>(a: X[]) => (random ? shuffle(a) : a);
  const lv = (i: number): Level => (level === 'mixed' ? levelAt(i) : level);
  const ez = <X extends Item>(it: X, i: number): X => (lv(i) === 'easy' && it.t === 'choice' ? (easier(it) as X) : it);
  const sz = (board: keyof typeof SIZE) => (j: number) => SIZE[board][lv(j)];
  const rounds = r.rounds ?? [];
  const terms = r.terms ?? [];
  const events = r.events ?? [];
  switch (meta.board) {
    case 'tf': return mix((r.statements ?? []).map(tfOf));
    case 'short':
      return mix(rounds.filter((x) => x.options.length >= 1).map((x) => ({ t: 'short' as const, q: x.q, accept: x.options, answer: 0, explain: x.explain })));
    case 'match': return chunks(mix(terms), sz('match')).map((c) => ({ t: 'match' as const, pairs: c.map((p) => ({ a: p.term, b: p.def })) }));
    case 'memory': return chunks(mix(terms), sz('memory')).map((c) => ({ t: 'memory' as const, pairs: c.map((p) => ({ a: p.term, b: p.def })) }));
    case 'flash': return mix(terms).map((p) => ({ t: 'flash' as const, front: p.term, back: p.def }));
    case 'columns': {
      const names: L[] = [];
      for (const p of terms) if (!names.some((n) => textOf(n, lang) === textOf(p.def, lang))) names.push(p.def);
      if (names.length < 2) return [];
      const cols: [L, L] = [names[0], names[1]];
      const items = terms.map((p) => ({ x: p.term, col: textOf(p.def, lang) === textOf(cols[0], lang) ? 0 : textOf(p.def, lang) === textOf(cols[1], lang) ? 1 : -1 })).filter((x) => x.col >= 0);
      return chunks(mix(items), sz('columns')).map((c) => ({ t: 'columns' as const, cols, items: c }));
    }
    case 'order': {
      if (meta.format === 'sentences') {
        return mix(events).map((e) => {
          const words = textOf(e.text, lang).split(/\s+/).filter(Boolean);
          return { t: 'order' as const, parts: words.map(same), words: true };
        }).filter((x) => x.parts.length >= 2);
      }
      // chronology: several random sets of dated events, each to put in order
      const dated = events.filter((e) => Number.isFinite(e.year));
      if (Math.min(SIZE.order.easy, dated.length) < 2) return [];
      const count = Math.max(1, Math.min(8, Math.ceil((dated.length * 1.5) / Math.min(SIZE.order.medium, dated.length))));
      const out: Item[] = [];
      for (let i = 0; i < count; i++) {
        const k = Math.min(SIZE.order[lv(i)], dated.length);
        const pick: HistEvent[] = [];
        for (const e of shuffle(dated)) { if (pick.length >= k) break; if (!pick.some((p) => p.year === e.year)) pick.push(e); }
        pick.sort((a, b) => a.year - b.year);
        out.push({ t: 'order', parts: pick.map((e) => e.text), labels: pick.map((e) => e.label ?? same(String(e.year))) });
      }
      return out;
    }
    default: break;
  }
  // choice boards
  if (meta.pairOf) {
    const dated = events.filter((e) => Number.isFinite(e.year));
    const out: Item[] = [];
    const seen = new Set<string>();
    const want = Math.min(12, Math.max(3, dated.length));
    for (let tries = 0; out.length < want && tries < 200; tries++) {
      const [a, b] = shuffle(dated).slice(0, 2);
      if (!a || !b || a.year === b.year) continue;
      const key = [a.text.uz + a.text.kaa, b.text.uz + b.text.kaa].sort().join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      const right = meta.pairOf === 'earlier' ? (a.year < b.year ? 0 : 1) : (a.year > b.year ? 0 : 1);
      const lab = (e: HistEvent) => e.label ?? same(String(e.year));
      out.push({ t: 'choice', qKey: meta.qKey, options: [a.text, b.text], answer: right, ordered: true,
        explain: same(`${textOf(a.text, lang)} — ${textOf(lab(a), lang)}; ${textOf(b.text, lang)} — ${textOf(lab(b), lang)}`) });
    }
    return out;
  }
  if (meta.format === 'mixed') {
    const list: Item[] = [...rounds.filter((x) => x.options.length >= 2).map((x) => choiceOf(x, random)), ...(r.statements ?? []).map(tfOf)];
    return mix(list).map((it, i) => ez(it, i));
  }
  const playable = rounds.filter((x) => x.options.length >= 2);
  if (meta.chain) {
    // fixed order; each question shows the previous answer it grows from
    return playable.map((x, i) => ({ ...ez(choiceOf(x, random), i), prev: i > 0 ? playable[i - 1].options[playable[i - 1].answer] : undefined }));
  }
  return mix(playable.map((x) => ({ ...choiceOf(x, random), qKey: meta.qKey }))).map((it, i) => ez(it, i));
}

/** Solo verdict by share of correct answers. */
export const verdictOf = (right: number, total: number): 'great' | 'good' | 'try' => {
  const k = total > 0 ? right / total : 0;
  return k >= 0.8 ? 'great' : k >= 0.5 ? 'good' : 'try';
};

/** Places for the final ranking: equal scores share a place (1, 1, 2 …). */
export function placesOf(scores: number[]): { player: number; score: number; place: number }[] {
  const sorted = scores.map((score, player) => ({ player, score })).sort((a, b) => b.score - a.score || a.player - b.player);
  let place = 0; let last = Number.NaN;
  return sorted.map((x) => { if (x.score !== last) { place += 1; last = x.score; } return { ...x, place }; });
}

/** short answers: case, spaces, quotes and apostrophe variants do not matter */
export const norm = (s: string) => s.toLowerCase().normalize('NFC').replace(/[‘’ʻʼ`´']/g, '').replace(/[«»"“”.,!?;:()\-–—]/g, ' ').replace(/\s+/g, ' ').trim();
export const shortOk = (typed: string, accept: string[]) => {
  const t = norm(typed);
  return !!t && accept.some((a) => { const n = norm(a); return !!n && (n === t || (n.length > 4 && (n.includes(t) && t.length >= n.length - 2))); });
};

/* ───────────────────────── quick-entry text format (editor) ───────────────────────── */

const mk = (lang: Lang, s: string): L => ({ uz: '', kaa: '', ru: '', [lang]: s.trim() });
const val = (v: L | undefined, lang: Lang) => (v?.[lang] ?? '').trim();
const splitExplain = (line: string) => { const i = line.indexOf('||'); return i < 0 ? [line, ''] : [line.slice(0, i), line.slice(i + 2)]; };

/** "1492", "-329", "mil. avv. 329", "329 до н. э." → number (BC negative) */
export function parseYear(s: string): number | null {
  const m = s.match(/\d{1,4}/);
  if (!m) return null;
  const n = Number(m[0]);
  return /^\s*-|avv|ávv|до\s*н|bc|b\.c/i.test(s) ? -n : n;
}

export interface Parsed { rounds?: ChoiceItem[]; statements?: Statement[]; terms?: Term[]; events?: HistEvent[]; errors: number[] }

/** Read the editor's text box: one item per line, in the given language only. */
export function parseLines(format: Format, text: string, lang: Lang): Parsed {
  const lines = text.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const out: Parsed = { errors: [] };
  const choice = (line: string, i: number, clues = false): ChoiceItem | null => {
    const [main, ex] = splitExplain(line);
    const parts = main.split('|').map((s) => s.trim());
    if (parts.length < 3) { out.errors.push(i + 1); return null; }
    const [head, ...opts] = parts;
    const options = opts.filter(Boolean);
    if (options.length < 2) { out.errors.push(i + 1); return null; }
    const star = options.findIndex((o) => o.startsWith('*'));
    const item: ChoiceItem = { q: mk(lang, clues ? '' : head), options: options.map((o) => mk(lang, o.replace(/^\*\s*/, ''))), answer: Math.max(0, star) };
    if (clues) item.hints = head.split(';').map((h) => h.trim()).filter(Boolean).map((h) => mk(lang, h));
    if (/^\d{1,4}$/.test(options[0].replace('*', '')) || /asr|ásir|век/i.test(options.join(' '))) item.ordered = true;
    if (ex.trim()) item.explain = mk(lang, ex);
    return item;
  };
  const tf = (line: string, i: number): Statement | null => {
    const m = line.match(/^([+\-–])\s*(.+)$/);
    if (!m) { out.errors.push(i + 1); return null; }
    const [text, ex] = splitExplain(m[2]);
    return { text: mk(lang, text), isTrue: m[1] === '+', explain: mk(lang, ex) };
  };
  lines.forEach((line, i) => {
    switch (format) {
      case 'choice': case 'cloze': case 'clues': { const c = choice(line, i, format === 'clues'); if (c) (out.rounds ??= []).push(c); break; }
      case 'short': {
        const [main, ex] = splitExplain(line);
        const [q, ...acc] = main.split('|').map((s) => s.trim());
        if (!q || !acc.filter(Boolean).length) { out.errors.push(i + 1); break; }
        (out.rounds ??= []).push({ q: mk(lang, q), options: acc.filter(Boolean).map((a) => mk(lang, a.replace(/^\*\s*/, ''))), answer: 0, ...(ex.trim() ? { explain: mk(lang, ex) } : {}) });
        break;
      }
      case 'tf': { const s = tf(line, i); if (s) (out.statements ??= []).push(s); break; }
      case 'mixed': {
        if (/^[+\-–]\s/.test(line)) { const s = tf(line, i); if (s) (out.statements ??= []).push(s); } else { const c = choice(line, i); if (c) (out.rounds ??= []).push(c); }
        break;
      }
      case 'pairs': case 'columns': {
        const k = line.indexOf('=');
        const a = k < 0 ? '' : line.slice(0, k).trim(), b = k < 0 ? '' : line.slice(k + 1).trim();
        if (!a || !b) { out.errors.push(i + 1); break; }
        (out.terms ??= []).push({ term: mk(lang, a), def: mk(lang, b) });
        break;
      }
      case 'years': {
        const k = line.indexOf('|');
        const y = k < 0 ? null : parseYear(line.slice(0, k));
        const text = k < 0 ? '' : line.slice(k + 1).trim();
        if (y === null || !text) { out.errors.push(i + 1); break; }
        (out.events ??= []).push({ year: y, label: mk(lang, line.slice(0, k).trim()), text: mk(lang, text) });
        break;
      }
      case 'sentences': {
        if (line.split(/\s+/).length < 2) { out.errors.push(i + 1); break; }
        (out.events ??= []).push({ year: i + 1, text: mk(lang, line) });
        break;
      }
    }
  });
  return out;
}

/** The editor text of a material (to edit it again). */
export function toLines(format: Format, r: Resource, lang: Lang): string {
  const choice = (x: ChoiceItem, clues = false) => {
    const head = clues ? (x.hints ?? []).map((h) => val(h, lang)).join(' ; ') : val(x.q, lang);
    const opts = x.options.map((o, i) => (i === x.answer ? '*' : '') + val(o, lang));
    const ex = val(x.explain, lang);
    return [head, ...opts].join(' | ') + (ex ? ` || ${ex}` : '');
  };
  const tf = (s: Statement) => `${s.isTrue ? '+' : '-'} ${val(s.text, lang)}${val(s.explain, lang) ? ` || ${val(s.explain, lang)}` : ''}`;
  switch (format) {
    case 'choice': case 'cloze': case 'clues': return (r.rounds ?? []).map((x) => choice(x, format === 'clues')).join('\n');
    case 'short': return (r.rounds ?? []).map((x) => [val(x.q, lang), ...x.options.map((o) => val(o, lang))].join(' | ') + (val(x.explain, lang) ? ` || ${val(x.explain, lang)}` : '')).join('\n');
    case 'tf': return (r.statements ?? []).map(tf).join('\n');
    case 'mixed': return [...(r.rounds ?? []).map((x) => choice(x)), ...(r.statements ?? []).map(tf)].join('\n');
    case 'pairs': case 'columns': return (r.terms ?? []).map((p) => `${val(p.term, lang)} = ${val(p.def, lang)}`).join('\n');
    case 'years': return (r.events ?? []).map((e) => `${val(e.label, lang) || e.year} | ${val(e.text, lang)}`).join('\n');
    case 'sentences': return (r.events ?? []).map((e) => val(e.text, lang)).join('\n');
  }
}
