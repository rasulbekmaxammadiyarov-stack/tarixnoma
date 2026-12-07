import { unzipSync, strFromU8 } from 'fflate';
import type { L, MCQ } from '@/data/types';

/*
 * Test file import: JSON, CSV or XLSX → interactive test questions (MCQ).
 *
 * Table files (CSV / XLSX): first row = headers. Recognised columns (any case, any of the names):
 *   question | savol | soraw | вопрос          — the question (or question_uz / question_kaa / question_ru)
 *   A B C D E F  (or option1…6, variant1…6)    — options (A_uz, A_kaa, A_ru … for several languages)
 *   answer | javob | juwap | ответ | correct    — A–F, 1–6 or the exact text of the right option
 *   explain | izoh | túsinik | пояснение        — optional explanation
 * JSON: an array (or { "questions": [...] }) of { question, options: [...], answer, explain };
 * any text may be a string or { "uz": "", "kaa": "", "ru": "" }.
 */
/** `unit` = how the position is counted: table/CSV row (default) or question number in a Word text. */
export type ImportError = { row: number; code: 'noQuestion' | 'fewOptions' | 'badAnswer'; unit?: 'row' | 'question' };
/** Non-blocking remarks (the question is imported). */
export type ImportWarning = { row: number; code: 'lessThan4' | 'answerConflict'; unit?: 'row' | 'question' };
export interface ImportResult {
  questions: MCQ[];
  errors: ImportError[];
  warnings?: ImportWarning[];
  fatal?: 'format' | 'empty' | 'noHeader' | 'json' | 'xlsx' | 'docx' | 'doc' | 'docEncrypted';
}

export type Lng = 'uz' | 'kaa' | 'ru';
type Texts = Partial<Record<Lng | 'any', string>>;

const fold = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[‘’'ʻ`ʼ"]/g, '').replace(/ı/g, 'i').replace(/[\s.()-]+/g, '_').replace(/^_|_$/g, '');
const Q_NAMES = ['question', 'savol', 'soraw', 'вопрос', 'q', 'text', 'matn'];
const A_NAMES = ['answer', 'javob', 'juwap', 'ответ', 'correct', 'togri_javob', 'duris_juwap', 'duris', 'правильный_ответ', 'key', 'kalit'];
const E_NAMES = ['explain', 'explanation', 'izoh', 'tusinik', 'tusindirme', 'tusindirmesi', 'пояснение', 'комментарий', 'note'];
const LANG_SUFFIX: Record<string, Lng> = { uz: 'uz', kaa: 'kaa', qq: 'kaa', kk: 'kaa', ru: 'ru' };

/** Split a header into its base name and an optional language suffix. */
function splitHeader(h: string): { base: string; lang: Lng | 'any' } {
  const f = fold(h);
  const m = f.match(/^(.*)_(uz|kaa|qq|kk|ru)$/);
  return m ? { base: m[1], lang: LANG_SUFFIX[m[2]] } : { base: f, lang: 'any' };
}
/** Option column → index 0..5 (A–F, 1–6, option1, variant1, вариант1). */
function optionIndex(base: string): number {
  if (/^[a-f]$/.test(base)) return base.charCodeAt(0) - 97;
  const m = base.match(/^(?:option|variant|вариант|v|opt)?_?([1-6])$/);
  return m ? Number(m[1]) - 1 : -1;
}

/**
 * Texts → L. Language-tagged texts (question_uz, {"ru": …}) go to their own language;
 * untagged text goes ONLY to the language chosen for the import. Nothing is copied into
 * the other languages: they stay "" until someone adds that translation.
 */
export function toL(t: Texts, lang: Lng = 'uz'): L | null {
  const pick = (k: Lng) => t[k]?.trim() || (k === lang ? t.any?.trim() ?? '' : '');
  const out: L = { uz: pick('uz'), kaa: pick('kaa'), ru: pick('ru') };
  return out.uz || out.kaa || out.ru ? out : null;
}
const textOf = (v: unknown): Texts => {
  if (v == null) return {};
  if (typeof v === 'string' || typeof v === 'number') return { any: String(v) };
  if (typeof v === 'object') { const o = v as Record<string, unknown>; return { uz: str(o.uz), kaa: str(o.kaa ?? o.qq), ru: str(o.ru), any: str(o.text ?? o.any) }; }
  return {};
};
const str = (v: unknown) => (v == null ? undefined : String(v));

/** Resolve an answer cell: letter, 1-based number (0-based when `zeroBased`) or option text. */
function resolveAnswer(raw: unknown, options: L[], zeroBased: boolean): number {
  if (raw == null || raw === '') return -1;
  if (typeof raw === 'number') return zeroBased ? raw : raw - 1;
  const t = textOf(raw);
  const s = (t.any ?? t.uz ?? t.kaa ?? t.ru ?? '').trim();
  if (/^[A-Fa-f]$/.test(s)) return s.toUpperCase().charCodeAt(0) - 65;
  if (/^[А-Га-г]$/.test(s)) return 'АБВГ'.indexOf(s.toUpperCase());
  if (/^\d+$/.test(s)) return zeroBased ? Number(s) : Number(s) - 1;
  const f = fold(s);
  return options.findIndex((o) => [o.uz, o.kaa, o.ru ?? ''].some((x) => x && fold(x) === f));
}

function finish(rows: { row: number; q: Texts; opts: Texts[]; answer: unknown; explain: Texts }[], zeroBased: boolean, lang: Lng): ImportResult {
  const questions: MCQ[] = [], errors: ImportError[] = [];
  for (const r of rows) {
    const q = toL(r.q, lang);
    const options = r.opts.map((o) => toL(o, lang)).filter((x): x is L => !!x);
    const blank = !q && options.length === 0 && (r.answer == null || r.answer === '');
    if (blank) continue;
    if (!q) { errors.push({ row: r.row, code: 'noQuestion' }); continue; }
    if (options.length < 2) { errors.push({ row: r.row, code: 'fewOptions' }); continue; }
    const answer = resolveAnswer(r.answer, options, zeroBased);
    if (answer < 0 || answer >= options.length) { errors.push({ row: r.row, code: 'badAnswer' }); continue; }
    const explain = toL(r.explain, lang);
    questions.push({ q, options: options.slice(0, 6), answer, ...(explain ? { explain } : {}) });
  }
  return { questions, errors, ...(questions.length === 0 && errors.length === 0 ? { fatal: 'empty' as const } : {}) };
}

/* ── tables (CSV / XLSX) ── */
export function parseTable(table: string[][], lang: Lng = 'uz'): ImportResult {
  const nonEmpty = table.filter((r) => r.some((c) => String(c ?? '').trim()));
  if (nonEmpty.length === 0) return { questions: [], errors: [], fatal: 'empty' };
  const headerIdx = table.indexOf(nonEmpty[0]);
  const header = table[headerIdx].map((h) => splitHeader(String(h ?? '')));
  const col = { q: [] as [number, Lng | 'any'][], a: -1, e: [] as [number, Lng | 'any'][], o: [] as [number, number, Lng | 'any'][] };
  header.forEach(({ base, lang }, i) => {
    if (Q_NAMES.includes(base)) col.q.push([i, lang]);
    else if (A_NAMES.includes(base)) col.a = i;
    else if (E_NAMES.includes(base)) col.e.push([i, lang]);
    else { const oi = optionIndex(base); if (oi >= 0) col.o.push([i, oi, lang]); }
  });
  if (!col.q.length || col.o.length < 2 || col.a < 0) return { questions: [], errors: [], fatal: 'noHeader' };
  const n = Math.max(...col.o.map(([, oi]) => oi)) + 1;
  const rows = table.slice(headerIdx + 1).map((cells, k) => {
    const get = (i: number) => String(cells[i] ?? '');
    const q: Texts = {}; col.q.forEach(([i, lg]) => { q[lg] = get(i); });
    const e: Texts = {}; col.e.forEach(([i, lg]) => { e[lg] = get(i); });
    const opts: Texts[] = Array.from({ length: n }, () => ({}));
    col.o.forEach(([i, oi, lg]) => { opts[oi][lg] = get(i); });
    return { row: headerIdx + k + 2, q, opts, answer: get(col.a).trim(), explain: e };
  });
  return finish(rows, false, lang);
}

/** RFC 4180 CSV with delimiter detection (, ; or tab). */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, '');
  const first = src.split(/\r?\n/, 1)[0] ?? '';
  const delim = [';', '\t', ','].map((d) => [d, first.split(d).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const rows: string[][] = []; let row: string[] = []; let cell = ''; let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && src[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

/** First worksheet of an .xlsx file as a table of strings. */
export function readXlsx(buf: ArrayBuffer): string[][] {
  const files = unzipSync(new Uint8Array(buf), {
    filter: (f) => f.originalSize < 30 * 1024 * 1024 && (f.name === 'xl/sharedStrings.xml' || f.name === 'xl/workbook.xml' || f.name === 'xl/_rels/workbook.xml.rels' || /^xl\/worksheets\/sheet\d+\.xml$/.test(f.name)),
  });
  const xml = (name: string) => (files[name] ? new DOMParser().parseFromString(strFromU8(files[name]), 'application/xml') : null);
  const shared = [...(xml('xl/sharedStrings.xml')?.getElementsByTagName('si') ?? [])].map((si) => [...si.getElementsByTagName('t')].map((t) => t.textContent ?? '').join(''));
  // first sheet in workbook order
  let sheetPath = Object.keys(files).filter((n) => n.startsWith('xl/worksheets/')).sort()[0];
  const wb = xml('xl/workbook.xml'), rels = xml('xl/_rels/workbook.xml.rels');
  const firstSheet = wb?.getElementsByTagName('sheet')[0];
  const rid = firstSheet?.getAttribute('r:id') ?? firstSheet?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
  const target = rid ? [...(rels?.getElementsByTagName('Relationship') ?? [])].find((r) => r.getAttribute('Id') === rid)?.getAttribute('Target') : null;
  if (target) { const p = target.startsWith('/') ? target.slice(1) : `xl/${target}`; if (files[p]) sheetPath = p; }
  const sheet = sheetPath ? xml(sheetPath) : null;
  if (!sheet) throw new Error('xlsx');
  const table: string[][] = [];
  for (const row of [...sheet.getElementsByTagName('row')]) {
    const r = Number(row.getAttribute('r') ?? table.length + 1) - 1;
    const cells: string[] = [];
    for (const c of [...row.getElementsByTagName('c')]) {
      const ref = c.getAttribute('r') ?? '';
      const letters = ref.replace(/\d+/g, '');
      const ci = letters ? [...letters].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1 : cells.length;
      const type = c.getAttribute('t');
      const v = c.getElementsByTagName('v')[0]?.textContent ?? '';
      cells[ci] = type === 's' ? shared[Number(v)] ?? '' : type === 'inlineStr' ? [...c.getElementsByTagName('t')].map((t) => t.textContent ?? '').join('') : v;
    }
    table[r] = Array.from(cells, (x) => x ?? '');
  }
  return Array.from(table, (x) => x ?? []);
}

/* ── JSON ── */
export function parseJson(text: string, lang: Lng = 'uz'): ImportResult {
  let data: unknown;
  try { data = JSON.parse(text.replace(/^﻿/, '')); } catch { return { questions: [], errors: [], fatal: 'json' }; }
  const obj = data as Record<string, unknown>;
  const list = Array.isArray(data) ? data
    : Array.isArray(obj?.questions) ? obj.questions
      : Array.isArray(obj?.mcq) ? obj.mcq
        : Array.isArray((obj?.quiz as Record<string, unknown>)?.mcq) ? (obj.quiz as Record<string, unknown>).mcq as unknown[] : null;
  if (!list) return { questions: [], errors: [], fatal: 'format' };
  const pick = (o: Record<string, unknown>, names: string[]) => { for (const k of Object.keys(o)) if (names.includes(fold(k))) return o[k]; return undefined; };
  const rows = list.map((item, i) => {
    const o = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const rawOpts = pick(o, ['options', 'variants', 'variantlar', 'варианты', 'choices', 'javoblar']);
    const opts = Array.isArray(rawOpts) ? rawOpts.map(textOf) : [];
    return { row: i + 1, q: textOf(pick(o, Q_NAMES)), opts, answer: pick(o, A_NAMES) as unknown, explain: textOf(pick(o, E_NAMES)) };
  });
  // TarixNoma's own export uses 0-based answers; files written by people use A–D or 1–4
  const zeroBased = rows.some((r) => r.answer === 0) || !!obj?.quiz || !!obj?.mcq;
  return finish(rows, zeroBased, lang);
}

/** File → bytes / text (falls back to FileReader where File lacks the modern methods). */
function readFile(file: File, as: 'buffer'): Promise<ArrayBuffer>;
function readFile(file: File, as: 'text'): Promise<string>;
function readFile(file: File, as: 'buffer' | 'text'): Promise<ArrayBuffer | string> {
  if (as === 'buffer' && typeof file.arrayBuffer === 'function') return file.arrayBuffer();
  if (as === 'text' && typeof file.text === 'function') return file.text();
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result as ArrayBuffer | string);
    fr.onerror = () => reject(fr.error);
    if (as === 'buffer') fr.readAsArrayBuffer(file); else fr.readAsText(file);
  });
}

/** Parse any supported test file. */
export async function parseQuizFile(file: File, lang: Lng = 'uz'): Promise<ImportResult> {
  const ext = (file.name.match(/\.([a-z0-9]+)$/i)?.[1] ?? '').toLowerCase();
  if (ext === 'json') return parseJson(await readFile(file, 'text'), lang);
  if (ext === 'csv') return parseTable(parseCsv(await readFile(file, 'text')), lang);
  if (ext === 'docx' || ext === 'doc') {
    const { parseWordFile } = await import('./wordImport');
    return parseWordFile(ext, await readFile(file, 'buffer'), lang);
  }
  if (ext === 'xlsx') {
    try { return parseTable(readXlsx(await readFile(file, 'buffer')), lang); } catch { return { questions: [], errors: [], fatal: 'xlsx' }; }
  }
  return { questions: [], errors: [], fatal: 'format' };
}

/* ── downloadable templates ── */
export const CSV_TEMPLATE = [
  'question_kaa;question_uz;question_ru;A;B;C;D;answer;explain',
  'Ámir Temur qashan tuwılǵan?;Amir Temur qaçon tuğilgan?;Когда родился Амир Темур?;1336;1370;1405;1220;A;Ámir Temur 1336-jılı Kesh qasındaǵı Xoja Ilǵar awılında tuwılǵan.',
  'Qaraqalpaqstannıń paytaxtı qaysı qala?;Qoraqalpoğiston poytaxti qaysi şahar?;Какой город — столица Каракалпакстана?;Xiywa;Nókis;Buxara;Tashkent;B;',
].join('\r\n');
export const JSON_TEMPLATE = JSON.stringify({
  questions: [
    { question: { kaa: 'Ámir Temur qashan tuwılǵan?', uz: 'Amir Temur qaçon tuğilgan?', ru: 'Когда родился Амир Темур?' }, options: ['1336', '1370', '1405', '1220'], answer: 'A',
      explain: { kaa: '1336-jılı Kesh qasında tuwılǵan.', uz: '1336-yilda Keş yaqinida tuğilgan.', ru: 'Родился в 1336 году близ Кеша.' } },
    { question: 'Qaraqalpaqstannıń paytaxtı qaysı qala?', options: ['Xiywa', 'Nókis', 'Buxara', 'Tashkent'], answer: 2 },
  ],
}, null, 2);

/* ── languages of a test ── */
/** the text of one language, without falling back to another language */
export const textIn = (v: L | undefined, lang: Lng): string => (v?.[lang] ?? '').trim();
/** set the `lang` text of v, keeping every other language as it is */
const putLang = (v: L | undefined, lang: Lng, s: string): L => ({ uz: v?.uz ?? '', kaa: v?.kaa ?? '', ru: v?.ru ?? '', [lang]: s });

/**
 * Add the `lang` texts of `incoming` to the existing questions in order (1st → 1st …).
 * Only that language is written: the other languages, the correct answer and extra
 * options stay as they are. Questions beyond the existing ones are appended.
 */
export function mergeTranslation(existing: MCQ[], incoming: MCQ[], lang: Lng): MCQ[] {
  const out = existing.map((q, i) => {
    const n = incoming[i];
    if (!n) return q;
    const explain = textIn(n.explain, lang) ? putLang(q.explain, lang, textIn(n.explain, lang)) : q.explain;
    return {
      ...q,
      q: putLang(q.q, lang, textIn(n.q, lang)),
      options: q.options.map((o, j) => (n.options[j] && textIn(n.options[j], lang) ? putLang(o, lang, textIn(n.options[j], lang)) : o)),
      ...(explain ? { explain } : {}),
    };
  });
  return [...out, ...incoming.slice(existing.length)];
}

