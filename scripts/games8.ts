/*
 * Builds the 8-sinf Jahon tarixi games of one language (uz, kaa or ru) from quick-entry text files
 * (`# kind | Title` header, then lines in the kind's format, blank line between games).
 * Usage: vite-node scripts/games8.ts <dir with 01.txt..25.txt> <keys.txt> <out.json> [uz|kaa|ru]
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseLines, contentCount } from '@/games/deck';
import { META } from '@/data/gameMeta';
import type { GameKind, Resource } from '@/data/types';

const [dir, keysFile, out, langArg = 'uz'] = process.argv.slice(2);
if (langArg !== 'uz' && langArg !== 'kaa' && langArg !== 'ru') throw new Error(`bad lang ${langArg}`);
const lang: 'uz' | 'kaa' | 'ru' = langArg;
/** the title / rules only in the game's own language (no automatic filling between languages) */
const only = (text: string) => ({ uz: '', kaa: '', ru: '', [lang]: text });
const topics = new Map<number, string>();
for (const line of readFileSync(keysFile, 'utf8').split('\n')) {
  const [n, id] = line.trim().split(/\s+/);
  if (n && id) topics.set(Number(n), id);
}
const now = Date.UTC(2026, 11, 11);
const list: Resource[] = [];
let bad = 0;
for (const f of readdirSync(dir).filter((x) => /^\d+\.txt$/.test(x)).sort()) {
  const n = Number(f.slice(0, -4));
  const topicId = topics.get(n);
  if (!topicId) throw new Error(`no topic for ${f}`);
  const blocks = readFileSync(join(dir, f), 'utf8').split(/\n(?=# )/).map((b) => b.trim()).filter(Boolean);
  blocks.forEach((b, i) => {
    const [head, ...rest] = b.split('\n');
    const m = /^#\s*(\w+)\s*\|\s*(.+)$/.exec(head);
    if (!m) throw new Error(`${f}: bad header ${head}`);
    const kind = m[1] as GameKind;
    const meta = META[kind];
    if (!meta) throw new Error(`${f}: unknown kind ${kind}`);
    const text = rest.filter((l) => l.trim()).join('\n');
    const p = parseLines(meta.format, text, lang);
    const r: Resource = {
      id: `${lang}8-${String(n).padStart(2, '0')}-${i + 1}`, type: 'game', grade: 8, track: 'world', topicId, lang, game: kind,
      title: only(m[2].trim()), description: only(meta.rules[lang] ?? ''), tags: [],
      ...(p.rounds ? { rounds: p.rounds } : {}), ...(p.statements ? { statements: p.statements } : {}),
      ...(p.terms ? { terms: p.terms } : {}), ...(p.events ? { events: p.events } : {}),
      tier: 'pro', custom: true, createdAt: now, updatedAt: now,
    };
    const c = contentCount(r, meta);
    if (p.errors.length || c < meta.min) { bad++; console.error(`${f} #${i + 1} ${kind}: errors at lines ${p.errors.join(',')} count ${c}`); }
    list.push(r);
  });
}
writeFileSync(out, JSON.stringify(list));
const kinds = new Set(list.map((r) => r.game));
console.log(`${list.length} games, ${kinds.size} kinds, ${bad} bad`);
