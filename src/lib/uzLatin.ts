/*
 * Uzbek: old Latin spelling → updated Latin alphabet.
 *   O‘ o‘ → Ö ö    G‘ g‘ → Ğ ğ    Sh sh → Ş ş    Ch ch → Ç ç    (ng stays ng)
 * Used only for the built-in Uzbek texts (dictionary, curriculum, games). Text a teacher or admin
 * types is never converted. The separation sign (ma’lumot, san’at, Qur’on) stays as it is.
 * An earlier version wrote ng as ñ; such built-in text is turned back into ng here.
 */

const AP = '‘’\'ʻʼ`';
const AP_RE = new RegExp(`[${AP}]`);
/** product names and similar words that are not Uzbek */
const KEEP_WORDS = new Set(['powerpoint', 'chrome', 'excel', 'microsoft', 'english', 'push', 'shift', 'ctrl', 'webm', 'png', 'jpg', 'jpeg', 'qaraqalpaqsha', 'chat']);

/** 'ş' written in the case of the matched digraph: sh → ş, Sh/SH → Ş */
const cased = (m: string, letter: string) => (m[0] === m[0].toUpperCase() ? letter.toUpperCase() : letter);

function convertWord(w: string): string {
  if (KEEP_WORDS.has(w.toLowerCase())) return w;
  const caps = w.length > 1 && w === w.toUpperCase();
  return w
    .replace(new RegExp(`([OoGg])[${AP}]`, 'g'), (_, c: string) => ({ O: 'Ö', o: 'ö', G: 'Ğ', g: 'ğ' })[c] as string)
    .replace(/sh/gi, (m) => cased(m, 'ş'))
    .replace(/ch/gi, (m) => cased(m, 'ç'))
    // undo the earlier ng → ñ: ñg stood for ngg (söñgi = so‘nggi) except in a few names
    .replace(/([Mm])añgub/g, '$1angub').replace(/([Çç])iñgiz/g, '$1ingiz').replace(/yeñganman/g, 'yenganman')
    .replace(/ñg/g, 'ngg').replace(/Ñg/g, 'Ngg').replace(/ÑG/g, 'NGG')
    .replace(/ñ/g, 'ng').replace(/Ñ/g, caps ? 'NG' : 'Ng');
}

// {placeholders}, URLs, e-mails, file names and identifiers such as TELEGRAM_ADMIN_CHAT_ID / /start
const PROTECTED = /\{[^}]*\}|\b[A-Za-z0-9]+(?:_[A-Za-z0-9]+)+\b|(?<![\w])\/[a-z]+\b|https?:\/\/\S+|[\w.+-]+@[\w-]+\.[\w.]+|[\w.-]+\.(?:docx?|pptx?|xlsx|csv|json|pdf|mp4|mov|webm|jpe?g|png|webp)\b/gi;

/** Convert the words of a plain piece of text (no protected parts inside). */
function convertPlain(text: string): string {
  return text.replace(new RegExp(`[${AP}]*[\\p{L}\\p{M}][\\p{L}\\p{M}${AP}]*`, 'gu'), (tok) => {
    // an opening quote mark before the word is not part of it
    const lead = tok.match(new RegExp(`^[${AP}]*`))![0];
    let core = tok.slice(lead.length);
    // a closing quote mark after the word is not part of it — unless it makes o‘ / g‘ (bo‘, tog‘)
    let tail = '';
    const m = core.match(new RegExp(`[${AP}]+$`));
    if (m) {
      const before = core.slice(0, -m[0].length);
      const keep = /[OoGg]$/.test(before) ? 1 : 0;
      tail = m[0].slice(keep);
      core = before + m[0].slice(0, keep);
    }
    return lead + convertWord(core) + tail;
  });
}

/**
 * Convert one Uzbek string. {placeholders}, URLs, e-mails and file names are left untouched.
 * Idempotent: converting an already converted text changes nothing.
 */
export function uzLatin(text: string): string {
  if (!text || !(AP_RE.test(text) || /sh|ch|ñ/i.test(text))) return text;
  let out = '', last = 0;
  for (const m of text.matchAll(PROTECTED)) {
    out += convertPlain(text.slice(last, m.index)) + m[0];
    last = m.index! + m[0].length;
  }
  return out + convertPlain(text.slice(last));
}

/** True when a text still has letters of the old spelling (o‘ g‘ sh ch) or an ñ. */
export const hasOldUz = (text: string) => uzLatin(text) !== text;

/** All `uz` strings of a value, in order. */
export function uzStrings(v: unknown, out: string[] = []): string[] {
  if (Array.isArray(v)) v.forEach((x) => uzStrings(x, out));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (k === 'uz' && typeof x === 'string') out.push(x); else uzStrings(x, out); }
  return out;
}

/** `target` with its `uz` strings taken from `source` (same shape); null when the shapes differ. */
export function overlayUz<T>(target: T, source: unknown): T | null {
  if (Array.isArray(target)) {
    if (!Array.isArray(source) || source.length !== target.length) return null;
    const out = target.map((x, i) => overlayUz(x, source[i]));
    return out.includes(null) ? null : (out as T);
  }
  if (target && typeof target === 'object') {
    if (!source || typeof source !== 'object') return null;
    const s = source as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(target as Record<string, unknown>)) {
      if (k === 'uz' && typeof x === 'string') { if (typeof s.uz !== 'string') return null; out.uz = s.uz; continue; }
      const y = overlayUz(x, s[k]);
      if (y === null && x !== null) return null;
      out[k] = y;
    }
    return out as T;
  }
  return target;
}

/** Deep copy with every `uz` string field converted (built-in L / Text3 objects). */
export function uzLatinDeep<T>(v: T): T {
  if (Array.isArray(v)) return v.map(uzLatinDeep) as T;
  // plain data only (React components such as icons are kept as they are)
  if (v && typeof v === 'object' && !('$$typeof' in v)) {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) out[k] = k === 'uz' && typeof x === 'string' ? uzLatin(x) : uzLatinDeep(x);
    return out as T;
  }
  return v;
}
