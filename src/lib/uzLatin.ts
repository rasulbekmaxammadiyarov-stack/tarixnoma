/*
 * Uzbek: old Latin spelling → updated Latin alphabet.
 *   O‘ o‘ → Ö ö    G‘ g‘ → Ğ ğ    Sh sh → Ş ş    Ch ch → Ç ç    Ng ng → Ñ ñ
 * Used only for the built-in Uzbek texts (dictionary, curriculum, games). Text a teacher or admin
 * types is never converted. The separation sign (ma’lumot, san’at, Qur’on) stays as it is.
 */

const AP = '‘’\'ʻʼ`';
const AP_RE = new RegExp(`[${AP}]`);
/** n + g are two sounds here, not the ng letter: loanwords, and stem-final n + suffix -gi (keyin+gi …) */
const NG_ROOTS = ['angliya', 'ingliz', 'singap', 'mongol', 'kongo', 'angol', 'tango', 'pingv', 'flaming', 'ingush', 'tanganik', 'lingv', 'hongkong', 'gonkong', 'avangard',
  'keyingi', 'oldingi', 'bugungi'];
/** the ng letter before a / u inside the root (elsewhere ng + a/u is n + suffix -ga / -gan …) */
const NG_LETTER_ROOTS = ['kenga', 'tanga'];
/** names / forms where both sounds are heard: ñ + g */
const NG_BOTH = ['mangub', 'chingiz', 'çingiz', 'yengan'];
/** product names and similar words that are not Uzbek */
const KEEP_WORDS = new Set(['powerpoint', 'chrome', 'excel', 'microsoft', 'english', 'push', 'shift', 'ctrl', 'webm', 'png', 'jpg', 'jpeg', 'qaraqalpaqsha']);

/** 'ş' written in the case of the matched digraph: sh → ş, Sh/SH → Ş */
const cased = (m: string, letter: string) => (m[0] === m[0].toUpperCase() ? letter.toUpperCase() : letter);

function convertWord(w: string): string {
  if (KEEP_WORDS.has(w.toLowerCase())) return w;
  const s = w
    .replace(new RegExp(`([OoGg])[${AP}]`, 'g'), (_, c: string) => ({ O: 'Ö', o: 'ö', G: 'Ğ', g: 'ğ' })[c] as string)
    .replace(/sh/gi, (m) => cased(m, 'ş'))
    .replace(/ch/gi, (m) => cased(m, 'ç'));
  const low = s.toLowerCase();
  return s.replace(/ng/gi, (m, i: number) => {
    const inRoot = (roots: string[]) => roots.some((root) => { const at = low.indexOf(root); return at >= 0 && i >= at && i < at + root.length; });
    if (inRoot(NG_ROOTS)) return m;
    if (inRoot(NG_BOTH)) return `${cased(m, 'ñ')}${m[1]}`;
    const next = low[i + 2] ?? '';
    // before r: two sounds (Vengriya, Stalingrad)
    if (next === 'r') return m;
    // before a / u: stem-final n + suffix (saqlan+gan, Hindiston+ga, men+ga) — unless the root has the letter
    if ((next === 'a' || next === 'u') && !inRoot(NG_LETTER_ROOTS)) return m;
    return cased(m, 'ñ');
  });
}

const PROTECTED = /\{[^}]*\}|https?:\/\/\S+|[\w.+-]+@[\w-]+\.[\w.]+|[\w.-]+\.(?:docx?|pptx?|xlsx|csv|json|pdf|mp4|mov|webm|jpe?g|png|webp)\b/gi;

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
  if (!text || !(AP_RE.test(text) || /sh|ch|ng/i.test(text))) return text;
  let out = '', last = 0;
  for (const m of text.matchAll(PROTECTED)) {
    out += convertPlain(text.slice(last, m.index)) + m[0];
    last = m.index! + m[0].length;
  }
  return out + convertPlain(text.slice(last));
}

/** True when a text still has letters of the old spelling (o‘ g‘ sh ch ng). */
export const hasOldUz = (text: string) => uzLatin(text) !== text;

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
