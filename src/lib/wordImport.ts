import { unzipSync, strFromU8, zipSync } from 'fflate';
import type { L, MCQ } from '@/data/types';
import { parseTable, type ImportError, type ImportResult, type ImportWarning, type Lng } from './quizImport';

/*
 * Word test files (.docx and old binary .doc) → interactive test questions.
 *
 * .docx: word/document.xml is read in document order — paragraphs (with automatic list numbering
 * rebuilt from numbering.xml, and bold / highlighted runs) and tables. A table whose first row has
 * the column names (Savol | A | B | C | D | Javob | Izoh …) is imported like a CSV sheet.
 * .doc:  the OLE compound file is opened, the WordDocument piece table is decoded to plain text
 * (cells end with \x07); formatting is not available there.
 *
 * The text parser accepts the usual ways teachers write tests:
 *   1. / 1) / Savol 1: / 1-savol …            question
 *   A) B) C) D) · A. B. · a) · А) Б) В) Г) · several options on one line · plain lines after the question
 *   correct answer: "Javob: B", "To‘g‘ri / Töğri javob: A", "Ответ: Б", * or + or ✓ before/after the option,
 *   a bold / highlighted option, or an answer key at the end ("Javoblar: 1-A, 2-C …")
 *   explanation: "Izoh:", "Tushuntirish:", "Izoh —", "Пояснение:" (may continue on the next lines)
 */

export interface WordLine { text: string; marked?: boolean }
export type WordBlock = { kind: 'p'; text: string; marked: boolean } | { kind: 'table'; rows: string[][] };

/* ───────────────────────── .docx ───────────────────────── */
const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const kids = (el: Element, name: string) => [...el.childNodes].filter((n): n is Element => n.nodeType === 1 && (n as Element).localName === name);
const kid = (el: Element | undefined, name: string) => (el ? kids(el, name)[0] : undefined);
const wattr = (el: Element | undefined, name: string) => el?.getAttributeNS(W, name) ?? el?.getAttribute(`w:${name}`) ?? null;
const isOn = (el?: Element) => !!el && !/^(0|false|off|none)$/i.test(wattr(el, 'val') ?? 'true');

interface NumLevel { fmt: string; text: string; start: number }
function readNumbering(xml: Document | null) {
  const abstract = new Map<string, Map<number, NumLevel>>();
  const nums = new Map<string, string>();
  if (!xml) return { level: () => undefined as NumLevel | undefined };
  for (const a of [...xml.getElementsByTagNameNS(W, 'abstractNum')]) {
    const levels = new Map<number, NumLevel>();
    for (const lvl of kids(a, 'lvl')) {
      levels.set(Number(wattr(lvl, 'ilvl') ?? 0), {
        fmt: wattr(kid(lvl, 'numFmt'), 'val') ?? 'decimal',
        text: wattr(kid(lvl, 'lvlText'), 'val') ?? '%1.',
        start: Number(wattr(kid(lvl, 'start'), 'val') ?? 1),
      });
    }
    abstract.set(wattr(a, 'abstractNumId') ?? '', levels);
  }
  for (const n of [...xml.getElementsByTagNameNS(W, 'num')]) nums.set(wattr(n, 'numId') ?? '', wattr(kid(n, 'abstractNumId'), 'val') ?? '');
  return { level: (numId: string, ilvl: number) => abstract.get(nums.get(numId) ?? '')?.get(ilvl) };
}
const LATIN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', CYR = 'АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЭЮЯ';
function formatNumber(fmt: string, n: number) {
  if (/upperLetter/i.test(fmt)) return LATIN[(n - 1) % 26];
  if (/lowerLetter/i.test(fmt)) return LATIN[(n - 1) % 26].toLowerCase();
  if (/russianUpper/i.test(fmt)) return CYR[(n - 1) % CYR.length];
  if (/russianLower/i.test(fmt)) return CYR[(n - 1) % CYR.length].toLowerCase();
  if (/bullet|none/i.test(fmt)) return '';
  return String(n);
}

export function readDocx(buf: ArrayBuffer): WordBlock[] {
  const files = unzipSync(new Uint8Array(buf), {
    filter: (f) => (f.name === 'word/document.xml' || f.name === 'word/numbering.xml') && f.originalSize < 40 * 1024 * 1024,
  });
  if (!files['word/document.xml']) throw new Error('docx');
  const parse = (name: string) => (files[name] ? new DOMParser().parseFromString(strFromU8(files[name]), 'application/xml') : null);
  const doc = parse('word/document.xml')!;
  if (doc.getElementsByTagName('parsererror').length) throw new Error('docx');
  const numbering = readNumbering(parse('word/numbering.xml'));
  const counters = new Map<string, number[]>();
  const body = doc.getElementsByTagNameNS(W, 'body')[0];
  if (!body) throw new Error('docx');

  const paraText = (p: Element): { text: string; marked: boolean } => {
    let text = ''; let any = false; let allMarked = true;
    const walk = (el: Element) => {
      for (const n of [...el.childNodes]) {
        if (n.nodeType !== 1) continue;
        const e = n as Element;
        if (e.localName === 'r') {
          const rPr = kid(e, 'rPr');
          const marked = isOn(kid(rPr, 'b')) || isOn(kid(rPr, 'bCs')) || !!kid(rPr, 'highlight') || /^[0-9A-F]{6}$/i.test(wattr(kid(rPr, 'shd'), 'fill') ?? '') && !/^(auto|FFFFFF)$/i.test(wattr(kid(rPr, 'shd'), 'fill') ?? '');
          let runText = '';
          for (const c of [...e.childNodes]) {
            if (c.nodeType !== 1) continue;
            const ce = c as Element;
            if (ce.localName === 't') runText += ce.textContent ?? '';
            else if (ce.localName === 'tab') runText += '\t';
            else if (ce.localName === 'br' || ce.localName === 'cr') runText += '\n';
          }
          if (runText.trim()) { any = true; if (!marked) allMarked = false; }
          text += runText;
        } else if (['hyperlink', 'smartTag', 'ins', 'sdt', 'sdtContent', 'fldSimple', 'customXml'].includes(e.localName)) walk(e);
      }
    };
    walk(p);
    // automatic list numbering ("1." / "A)") is not part of the text — rebuild it
    const numPr = kid(kid(p, 'pPr'), 'numPr');
    const numId = wattr(kid(numPr, 'numId'), 'val');
    if (numId && numId !== '0') {
      const ilvl = Number(wattr(kid(numPr, 'ilvl'), 'val') ?? 0);
      const lvl = numbering.level(numId, ilvl);
      if (lvl && !/bullet|none/i.test(lvl.fmt)) {
        const c = counters.get(numId) ?? [];
        c[ilvl] = (c[ilvl] ?? lvl.start - 1) + 1;
        c.length = ilvl + 1;
        counters.set(numId, c);
        const label = lvl.text.replace(/%(\d)/g, (_, k) => formatNumber(numbering.level(numId, Number(k) - 1)?.fmt ?? lvl.fmt, c[Number(k) - 1] ?? 1));
        text = `${label} ${text}`;
      }
    }
    return { text, marked: any && allMarked };
  };

  const blocks: WordBlock[] = [];
  const visit = (el: Element) => {
    for (const n of [...el.childNodes]) {
      if (n.nodeType !== 1) continue;
      const e = n as Element;
      if (e.localName === 'p') {
        const { text, marked } = paraText(e);
        for (const line of text.split('\n')) blocks.push({ kind: 'p', text: line, marked });
      } else if (e.localName === 'tbl') {
        const rows = kids(e, 'tr').map((tr) => kids(tr, 'tc').map((tc) => [...tc.getElementsByTagNameNS(W, 'p')].map((p) => paraText(p).text.trim()).filter(Boolean).join(' ')));
        blocks.push({ kind: 'table', rows });
      } else if (['sdt', 'sdtContent', 'customXml'].includes(e.localName)) visit(e);
    }
  };
  visit(body);
  return blocks;
}

/* ───────────────────────── .doc (Word 97–2003) ───────────────────────── */
function u16(b: Uint8Array, o: number) { return b[o] | (b[o + 1] << 8); }
function u32(b: Uint8Array, o: number) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }

/** Minimal OLE compound file reader: returns the named streams. */
export function readCfb(data: Uint8Array): Map<string, Uint8Array> {
  const sig = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
  if (data.length < 512 || sig.some((v, i) => data[i] !== v)) throw new Error('doc');
  // every value read from the header is checked against the file size: random or hostile
  // bytes must fail fast instead of looping
  const shift = u16(data, 0x1e), mshift = u16(data, 0x20);
  if ((shift !== 9 && shift !== 12) || mshift !== 6) throw new Error('doc');
  const ss = 1 << shift, mss = 1 << mshift;
  const maxSectors = Math.ceil(data.length / ss);
  const nFat = u32(data, 0x2c), dirStart = u32(data, 0x30), cutoff = u32(data, 0x38);
  const miniFatStart = u32(data, 0x3c), nMiniFat = u32(data, 0x40);
  let difatStart = u32(data, 0x44); const nDifat = u32(data, 0x48);
  if (nFat === 0 || nFat > maxSectors || nDifat > maxSectors || nMiniFat > maxSectors || cutoff !== 4096) throw new Error('doc');
  const off = (sid: number) => {
    const o = (sid + 1) * ss;
    if (sid >= maxSectors || o + ss > data.length + ss) throw new Error('doc');
    return o;
  };
  const fatSectors: number[] = [];
  for (let i = 0; i < 109 && fatSectors.length < nFat; i++) fatSectors.push(u32(data, 0x4c + i * 4));
  for (let k = 0; k < nDifat && difatStart < 0xfffffffa; k++) {
    const base = off(difatStart);
    for (let i = 0; i < ss / 4 - 1 && fatSectors.length < nFat; i++) fatSectors.push(u32(data, base + i * 4));
    difatStart = u32(data, base + ss - 4);
  }
  const fat: number[] = [];
  for (const s of fatSectors) { const base = off(s); if (base + ss > data.length) throw new Error('doc'); for (let i = 0; i < ss / 4; i++) fat.push(u32(data, base + i * 4)); }
  if (fat.length > maxSectors * 2 + 128 && fat.length > 4096) fat.length = Math.max(maxSectors, 128);
  const chain = (start: number, table: number[]) => {
    const out: number[] = []; const seen = new Set<number>();
    for (let s = start; s < 0xfffffffa; s = table[s]) { if (seen.has(s) || s >= table.length || out.length > maxSectors * 64) throw new Error('doc'); seen.add(s); out.push(s); }
    return out;
  };
  const readChain = (start: number, size?: number) => {
    if (size !== undefined && size > data.length) throw new Error('doc');
    const sids = chain(start, fat);
    if (sids.length > maxSectors) throw new Error('doc');
    const buf = new Uint8Array(sids.length * ss);
    sids.forEach((s, i) => buf.set(data.subarray(off(s), off(s) + ss), i * ss));
    return size === undefined ? buf : buf.subarray(0, size);
  };
  const dir = readChain(dirStart);
  const entries: { name: string; type: number; start: number; size: number }[] = [];
  for (let o = 0; o + 128 <= dir.length; o += 128) {
    const len = u16(dir, o + 64);
    let name = ''; for (let i = 0; i < Math.max(0, len - 2); i += 2) name += String.fromCharCode(u16(dir, o + i));
    entries.push({ name, type: dir[o + 66], start: u32(dir, o + 116), size: u32(dir, o + 120) });
  }
  const root = entries.find((e) => e.type === 5);
  const miniStream = root ? readChain(root.start, root.size) : new Uint8Array();
  const miniFat: number[] = [];
  if (nMiniFat && miniFatStart < 0xfffffffa) { const mf = readChain(miniFatStart); for (let i = 0; i < mf.length / 4; i++) miniFat.push(u32(mf, i * 4)); }
  const streams = new Map<string, Uint8Array>();
  for (const e of entries) {
    if (e.type !== 2) continue;
    if (e.size > data.length) throw new Error('doc');
    if (e.size < cutoff) {
      const sids = chain(e.start, miniFat);
      const buf = new Uint8Array(sids.length * mss);
      sids.forEach((s, i) => buf.set(miniStream.subarray(s * mss, s * mss + mss), i * mss));
      streams.set(e.name, buf.subarray(0, e.size));
    } else streams.set(e.name, readChain(e.start, e.size));
  }
  return streams;
}

/** Main document text of a .doc file (paragraphs separated by \r, table cells ending with \x07). */
export function readDocText(buf: ArrayBuffer): string {
  const streams = readCfb(new Uint8Array(buf));
  const wd = streams.get('WordDocument');
  if (!wd || u16(wd, 0) !== 0xa5ec) throw new Error('doc');
  const flags = u16(wd, 0x0a);
  if (flags & 0x0100) throw new Error('docEncrypted');
  const table = streams.get(flags & 0x0200 ? '1Table' : '0Table');
  if (!table) throw new Error('doc');
  // FIB: base (32) → csw + fibRgW → cslw + fibRgLw → cbRgFcLcb + fibRgFcLcb
  let o = 32; const csw = u16(wd, o); o += 2 + csw * 2;
  const cslw = u16(wd, o); const rgLw = o + 2; o += 2 + cslw * 4;
  const ccpText = u32(wd, rgLw + 3 * 4);
  const rgFcLcb = o + 2;
  const fcClx = u32(wd, rgFcLcb + 33 * 8), lcbClx = u32(wd, rgFcLcb + 33 * 8 + 4);
  if (!lcbClx || fcClx + lcbClx > table.length) throw new Error('doc');
  // Clx: skip Prc entries (0x01), then the piece table (0x02)
  let p = fcClx;
  while (table[p] === 0x01) p += 3 + u16(table, p + 1);
  if (table[p] !== 0x02) throw new Error('doc');
  const lcb = u32(table, p + 1); const plc = p + 5;
  const n = (lcb - 4) / 12;
  if (!Number.isInteger(n) || n < 1) throw new Error('doc');
  const cp1252 = new TextDecoder('windows-1252'), utf16 = new TextDecoder('utf-16le');
  let text = '';
  for (let i = 0; i < n && text.length < ccpText; i++) {
    const cpStart = u32(table, plc + i * 4), cpEnd = u32(table, plc + (i + 1) * 4);
    const pcd = plc + (n + 1) * 4 + i * 8;
    const fcRaw = u32(table, pcd + 2);
    const compressed = (fcRaw & 0x40000000) !== 0;
    const len = Math.min(cpEnd - cpStart, ccpText - text.length);
    if (len <= 0) continue;
    if (compressed) { const fc = (fcRaw & 0x3fffffff) / 2; text += cp1252.decode(wd.subarray(fc, fc + len)); }
    else { const fc = fcRaw & 0x3fffffff; text += utf16.decode(wd.subarray(fc, fc + len * 2)); }
  }
  return text;
}

/**
 * .doc text → blocks: field codes dropped (results kept), table rows rebuilt from cell marks.
 * In the text stream every cell ends with \x07 and a row ends with one more \x07; an empty cell
 * looks the same, so the column count is taken from the table's first (header) row.
 */
export function docTextToBlocks(raw: string): WordBlock[] {
  let s = raw.replace(/\x13[^\x13\x14\x15]*\x14([^\x13\x15]*)\x15/g, '$1').replace(/\x13[^\x13\x15]*\x15/g, '');
  s = s.replace(/[\x0b\x0c]/g, '\r').replace(/[\x00-\x06\x08\x0e-\x1f]/g, '');
  const blocks: WordBlock[] = [];
  let rows: string[][] = []; let row: string[] = []; let cell: string[] = []; let para = '';
  let cols = 0;
  const flushTable = () => {
    if (row.length) { rows.push(row); row = []; }
    if (rows.length) blocks.push({ kind: 'table', rows });
    rows = []; cols = 0;
  };
  for (const ch of s) {
    if (ch === '\x07') {
      const text = [...cell, para].join(' ').replace(/\s+/g, ' ').trim(); cell = []; para = '';
      const rowFull = cols ? row.length >= cols : text === '' && row.length > 0;
      if (rowFull && text === '') { if (!cols) cols = row.length; rows.push(row); row = []; }
      else row.push(text);
      continue;
    }
    if (ch === '\r') {
      if (row.length || cell.length) { cell.push(para); para = ''; continue; } // a paragraph inside a cell
      flushTable();
      blocks.push({ kind: 'p', text: para, marked: false }); para = '';
      continue;
    }
    para += ch;
  }
  if (para && (row.length || cell.length)) cell.push(para);
  flushTable();
  if (para && !blocks.length) blocks.push({ kind: 'p', text: para, marked: false });
  return blocks;
}

/* ───────────────────────── text → questions ───────────────────────── */
const CYR_LET = 'АБВГДЕ', LAT_LET = 'ABCDEF';
/** Option letter → index (Latin A–F, Cyrillic А–Е). */
function letterIndex(ch: string) {
  const u = ch.toUpperCase();
  const c = CYR_LET.indexOf(u);
  if (c >= 0) return c;
  return LAT_LET.indexOf(u);
}
const LETTER = '[A-Fa-fА-Еа-е]';
const MARK_PRE = /^\s*(?:\*|\+|✓|✔|☑|✅)\s*/;
const MARK_POST = /\s*(?:\*|\+|✓|✔|☑|✅|\((?:to[‘’'`ʻ]?g[‘’'`ʻ]?ri|durıs|durus|верно|правильно|правильный|correct)\))\s*$/i;
const Q_NUM = /^\s*(?:(?:savol|soraw|вопрос|question|test)\s*(?:№|#)?\s*(\d{1,3})\s*[.):\-—–]?|(?:№|#)?\s*(\d{1,3})\s*[.)\]](?!\d)|(\d{1,3})\s*[-–—]\s*(?:savol|soraw|вопрос)\s*[.:]?)\s*(.*)$/i;
const Q_WORD = /^\s*(?:savol|soraw|вопрос|question)\s*[:.\-—]\s*(.+)$/i;
const OPTION = new RegExp(`^\\s*(?:\\*|\\+|✓|✔|☑|✅)?\\s*(${LETTER})\\s*[).\\]:]\\s*(.*)$`);
const ANSWER = /^\s*(?:t(?:o[‘’'`ʻ]?|ö)(?:g[‘’'`ʻ]?|ğ)ri\s+javob|durıs\s+juwap|durus\s+juwap|javob|juwap|правильный\s+ответ|верный\s+ответ|ответ|correct\s+answer|answer|kalit)\s*[:\-—–=]\s*(.+)$/i;
const EXPLAIN = /^\s*(?:izoh|izohi|tushuntirish|tuşuntiriş|túsinik|tusinik|túsindirme|tusindirme|пояснение|объяснение|комментарий|explanation|explain)\s*[:\-—–]\s*(.+)$/i;
const KEY = /^\s*(?:javoblar|t(?:o[‘’'`ʻ]?|ö)(?:g[‘’'`ʻ]?|ğ)ri\s+javoblar|javob\s+kaliti|javoblar\s+kaliti|kalitlar|juwaplar|durıs\s+juwaplar|ответы|ключ(?:\s+ответов)?|answers|answer\s+key)\s*[:\-—–]?\s*(.*)$/i;

interface DraftQ { num?: number; line: number; q: string; opts: { text: string; star: boolean; marked: boolean }[]; answer?: string; explain?: string; plain?: boolean }

/** Split "A) 1336  B) 1370  C) 1405" into options (letters must run A, B, C …). */
function inlineOptions(t: string): { letter: string; text: string; star: boolean }[] | null {
  const re = new RegExp(`(?:^|\\s+)(\\*|\\+)?\\s*(${LETTER})\\s*[).]\\s+`, 'g');
  const hits: { i: number; end: number; letter: string; star: boolean }[] = [];
  for (let m = re.exec(t); m; m = re.exec(t)) hits.push({ i: m.index, end: m.index + m[0].length, letter: m[2], star: !!m[1] });
  if (hits.length < 2 || hits[0].i !== 0) return null;
  for (let k = 0; k < hits.length; k++) if (letterIndex(hits[k].letter) !== letterIndex(hits[0].letter) + k) return null;
  return hits.map((h, k) => ({ letter: h.letter, text: t.slice(h.end, k + 1 < hits.length ? hits[k + 1].i : undefined).trim(), star: h.star }));
}
function stripMarks(text: string) {
  let star = false; let t = text;
  if (MARK_PRE.test(t)) { star = true; t = t.replace(MARK_PRE, ''); }
  if (MARK_POST.test(t)) { star = true; t = t.replace(MARK_POST, ''); }
  return { text: t.trim(), star };
}
const ends = (q: string) => /[?:？]\s*$/.test(q);
/** text in the import language only; the other languages stay empty */
const only = (s: string, lang: Lng): L => ({ uz: '', kaa: '', ru: '', [lang]: s });

export function parseQuizText(lines: WordLine[], lang: Lng = 'uz'): ImportResult {
  const qs: DraftQ[] = [];
  const key = new Map<number, string>();
  let cur: DraftQ | null = null;
  let mode: 'q' | 'opts' | 'plain' | 'explain' | 'after' | 'key' = 'q';
  const start = (line: number, q: string, num?: number) => { cur = { num, line, q: q.trim(), opts: [] }; qs.push(cur); mode = 'q'; };

  lines.forEach(({ text: raw, marked }, i) => {
    const t = raw.replace(/\s+/g, ' ').trim();
    if (!t) return;
    if (mode === 'key') {
      for (const m of t.matchAll(new RegExp(`(\\d{1,3})\\s*[-–.)=:]?\\s*(${LETTER})(?![A-Za-zА-Яа-я])`, 'g'))) key.set(Number(m[1]), m[2]);
      return;
    }
    const km = t.match(KEY);
    if (km && (!km[1] || /\d/.test(km[1]))) {
      mode = 'key';
      for (const m of (km[1] ?? '').matchAll(new RegExp(`(\\d{1,3})\\s*[-–.)=:]?\\s*(${LETTER})(?![A-Za-zА-Яа-я])`, 'g'))) key.set(Number(m[1]), m[2]);
      return;
    }
    const qm = t.match(Q_NUM);
    if (qm) { start(i + 1, qm[4] ?? '', Number(qm[1] ?? qm[2] ?? qm[3])); return; }
    const qw = t.match(Q_WORD);
    if (qw) { start(i + 1, qw[1]); return; }
    const c = cur as DraftQ | null;
    if (!c) { if (ends(t) && !OPTION.test(t)) start(i + 1, t); return; }
    const am = t.match(ANSWER);
    if (am) { c.answer = am[1].trim(); mode = 'after'; return; }
    const em = t.match(EXPLAIN);
    if (em) { c.explain = em[1].trim(); mode = 'explain'; return; }
    const inline = inlineOptions(t);
    if (inline) { for (const o of inline) { const s = stripMarks(o.text); c.opts.push({ text: s.text, star: o.star || s.star, marked: !!marked }); } mode = 'opts'; return; }
    const om = t.match(OPTION);
    if (om && (c.opts.length > 0 ? true : letterIndex(om[1]) === 0) && mode !== 'explain') {
      const s = stripMarks(om[2]);
      c.opts.push({ text: s.text, star: MARK_PRE.test(t) || s.star, marked: !!marked });
      mode = 'opts';
      return;
    }
    if (mode === 'explain') { c.explain = `${c.explain} ${t}`; return; }
    // a new unnumbered question after a finished one
    if ((mode === 'opts' || mode === 'after' || mode === 'plain') && ends(t) && c.opts.length >= 2) { start(i + 1, t); return; }
    if (mode === 'q') {
      if (c.q && ends(c.q)) { const s = stripMarks(t); c.opts.push({ text: s.text, star: s.star, marked: !!marked }); c.plain = true; mode = 'plain'; return; }
      c.q = c.q ? `${c.q} ${t}` : t;
      return;
    }
    if (mode === 'plain') { const s = stripMarks(t); c.opts.push({ text: s.text, star: s.star, marked: !!marked }); return; }
    if (mode === 'opts' && c.opts.length) { c.opts[c.opts.length - 1].text += ` ${t}`; }
  });

  const questions: MCQ[] = []; const errors: ImportError[] = []; const warnings: ImportWarning[] = [];
  qs.forEach((d, k) => {
    const row = d.num ?? k + 1;
    const unit = 'question' as const;
    const opts = d.opts.filter((o) => o.text);
    if (!d.q.trim()) { errors.push({ row, code: 'noQuestion', unit }); return; }
    if (opts.length < 2) { errors.push({ row, code: 'fewOptions', unit }); return; }
    // the right answer: explicit line → star/✓ → single bold/highlighted option → answer key
    const candidates: number[] = [];
    if (d.answer) {
      const a = d.answer.replace(/[).\].]+\s*$/, '').trim();
      const lm = a.match(new RegExp(`^(${LETTER})(?:\\s*[).:\\]]|\\s|$)`));
      let idx = lm ? letterIndex(lm[1]) : /^\d+$/.test(a) ? Number(a) - 1 : -1;
      if (idx < 0) { const f = a.toLowerCase(); idx = opts.findIndex((o) => o.text.toLowerCase() === f); }
      if (idx >= 0) candidates.push(idx);
    }
    const starred = opts.map((o, i) => (o.star ? i : -1)).filter((i) => i >= 0);
    if (starred.length === 1) candidates.push(starred[0]);
    const marked = opts.map((o, i) => (o.marked ? i : -1)).filter((i) => i >= 0);
    if (marked.length === 1 && opts.length > 1) candidates.push(marked[0]);
    if (d.num !== undefined && key.has(d.num)) candidates.push(letterIndex(key.get(d.num)!));
    const answer = candidates.find((i) => i >= 0 && i < opts.length);
    if (answer === undefined) { errors.push({ row, code: 'badAnswer', unit }); return; }
    if (new Set(candidates.filter((i) => i >= 0)).size > 1) warnings.push({ row, code: 'answerConflict', unit });
    if (opts.length < 4) warnings.push({ row, code: 'lessThan4', unit });
    questions.push({ q: only(d.q.trim(), lang), options: opts.slice(0, 6).map((o) => only(o.text, lang)), answer, ...(d.explain?.trim() ? { explain: only(d.explain.trim(), lang) } : {}) });
  });
  return { questions, errors, warnings, ...(questions.length === 0 && errors.length === 0 ? { fatal: 'empty' as const } : {}) };
}

/** Blocks → questions: header tables like a spreadsheet, the rest as text. */
export function parseWordBlocks(blocks: WordBlock[], lang: Lng = 'uz'): ImportResult {
  const out: ImportResult = { questions: [], errors: [], warnings: [] };
  const text: WordLine[] = [];
  for (const b of blocks) {
    if (b.kind === 'p') { text.push({ text: b.text, marked: b.marked }); continue; }
    const t = parseTable(b.rows, lang);
    if (!t.fatal) { out.questions.push(...t.questions); out.errors.push(...t.errors); out.warnings!.push(...(t.warnings ?? [])); continue; }
    // not a question table: read its cells as lines (e.g. a two-column layout)
    for (const r of b.rows) for (const cell of r) text.push({ text: cell });
  }
  const t = parseQuizText(text, lang);
  if (!t.fatal) { out.questions.push(...t.questions); out.errors.push(...t.errors); out.warnings!.push(...(t.warnings ?? [])); }
  if (out.questions.length === 0 && out.errors.length === 0) out.fatal = 'empty';
  return out;
}

/** Entry point used by parseQuizFile. A file that cannot be read never gets uploaded. */
export function parseWordFile(ext: 'docx' | 'doc', buf: ArrayBuffer, lang: Lng = 'uz'): ImportResult {
  const head = new Uint8Array(buf.slice(0, 8));
  const isZip = head[0] === 0x50 && head[1] === 0x4b;
  const isCfb = head[0] === 0xd0 && head[1] === 0xcf;
  const startText = new TextDecoder('latin1').decode(new Uint8Array(buf.slice(0, 512))).trimStart().toLowerCase();
  try {
    // ".doc" files are sometimes really .docx, RTF or HTML saved under the old extension
    if (isZip) return parseWordBlocks(readDocx(buf), lang);
    if (isCfb) return parseWordBlocks(docTextToBlocks(readDocText(buf)), lang);
    if (startText.startsWith('{\\rtf')) return parseQuizText(rtfToText(new TextDecoder('latin1').decode(buf)).split('\n').map((x) => ({ text: x })), lang);
    if (/^(<!doctype html|<html|<\?xml)/.test(startText)) {
      const doc = new DOMParser().parseFromString(new TextDecoder().decode(buf), 'text/html');
      const lines = [...doc.body.querySelectorAll('p, li, h1, h2, h3, h4, div, td')].filter((e) => !e.querySelector('p, li, div')).map((e) => ({ text: e.textContent ?? '', marked: !!e.querySelector('b, strong') && (e.querySelector('b, strong')!.textContent ?? '').trim() === (e.textContent ?? '').trim() }));
      return parseQuizText(lines, lang);
    }
    return { questions: [], errors: [], fatal: ext };
  } catch (e) {
    const code = (e as Error).message;
    return { questions: [], errors: [], fatal: code === 'docEncrypted' ? 'docEncrypted' : ext };
  }
}

/** Small RTF → text tokenizer (paragraphs, tabs/cells, \uN Unicode, \'xx code page; skips tables of fonts etc.). */
export function rtfToText(rtf: string): string {
  const SKIP = /^(fonttbl|colortbl|stylesheet|info|pict|header|headerl|headerr|footer|footerl|footerr|listtable|listoverridetable|rsidtbl|generator|themedata|colorschememapping|latentstyles|datastore|xmlnstbl|pgdsctbl|fldinst|object|shppict|nonshppict|filetbl|revtbl|bkmkstart|bkmkend)$/;
  const cp = new TextDecoder('windows-1252');
  let out = ''; let skip = false; let uc = 1; let pending = 0;
  const stack: { skip: boolean; uc: number }[] = [];
  for (let i = 0; i < rtf.length; i++) {
    const c = rtf[i];
    if (c === '{') { stack.push({ skip, uc }); continue; }
    if (c === '}') { const st = stack.pop(); if (st) { skip = st.skip; uc = st.uc; } continue; }
    if (c === '\r' || c === '\n') continue;
    if (c === '\\') {
      const n = rtf[i + 1];
      if (n === '\\' || n === '{' || n === '}') { if (!skip) out += n; i++; continue; }
      if (n === "'") {
        const hex = rtf.substr(i + 2, 2); i += 3;
        if (pending > 0) { pending--; continue; }
        if (!skip) out += cp.decode(new Uint8Array([parseInt(hex, 16) || 32]));
        continue;
      }
      if (n === '*') { skip = true; i++; continue; }
      if (n === '~') { if (!skip) out += ' '; i++; continue; }
      if (n === '-' || n === '_') { i++; continue; }
      const m = /^([a-zA-Z]+)(-?\d+)? ?/.exec(rtf.slice(i + 1, i + 48));
      if (!m) { i++; continue; }
      const word = m[1], arg = m[2];
      const groupStart = rtf[i - 1] === '{';
      i += m[0].length;
      if (groupStart && SKIP.test(word)) skip = true;
      else if (word === 'par' || word === 'line' || word === 'row' || word === 'sect' || word === 'page') { if (!skip) out += '\n'; }
      else if (word === 'tab' || word === 'cell') { if (!skip) out += '\t'; }
      else if (word === 'u' && arg) { if (!skip) out += String.fromCharCode((Number(arg) + 65536) % 65536); pending = uc; }
      else if (word === 'uc' && arg) uc = Number(arg);
      continue;
    }
    if (pending > 0) { pending--; continue; }
    if (!skip) out += c;
  }
  return out;
}

/** A small example .docx teachers can download and fill in (built in the browser). */
export function makeDocxTemplate(): Uint8Array {
  const esc = (x: string) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const para = (text: string, bold = false) => `<w:p><w:r>${bold ? '<w:rPr><w:b/></w:rPr>' : ''}<w:t xml:space="preserve">${esc(text)}</w:t></w:r></w:p>`;
  const lines: [string, boolean?][] = [
    ['TarixNoma — Word test namunasi / Word test úlgisi', true], [''],
    ['1. Amir Temur qaçon tuğilgan?'], ['A) 1320'], ['B) 1336'], ['C) 1370'], ['D) 1405'], ['Javob: B'], ['Izoh: Amir Temur 1336-yilda Keş yaqinida tuğilgan.'], [''],
    ['2. Qaraqalpaqstannıń paytaxtı qaysı qala?'], ['A) Xiywa'], ['*B) Nókis'], ['C) Buxara'], ['D) Tashkent'], ['Túsinik: Nókis 1939-jıldan paytaxt.'], [''],
    ['3. Qaysi biri yozma manba?'], ['A) Sopol idish'], ['B) Qölyozma', true], ['C) Toş bolta'], ['D) Qal’a devori'],
  ];
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="${W}"><w:body>${lines.map(([t, b]) => para(t, b)).join('')}</w:body></w:document>`;
  const enc = new TextEncoder();
  return zipSync({
    '[Content_Types].xml': enc.encode('<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),
    '_rels/.rels': enc.encode('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),
    'word/document.xml': enc.encode(doc),
  });
}
