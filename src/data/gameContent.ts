/*
 * Content for the 24 per-grade games added in database v4. Most of it is generated from the
 * curriculum topics of the grade (events, terms, questions, persons) — so every grade 5–11
 * gets Uzbekistan, Karakalpakstan and world history content in all three languages — and the
 * rest comes from the hand-written bank (gameBank.ts). Generation is deterministic; the games
 * shuffle questions and options when played.
 */
import { GRADES, type ChoiceItem, type Grade, type HistEvent, type L, type Lang, type MapQuestion, type PersonItem, type Resource, type RouteItem, type Statement, type Term, type Topic } from './types';
import { TOPICS } from './topics';
import { personSets } from './classroomGames';
import { CITIES, MAP_QUESTIONS } from './games';
import { CAUSES, MAP_FACTS, MONUMENTS, NEIGHBORS, NICKNAMES, ROUTES, inGrade } from './gameBank';
import { CATEGORY_LABEL, META } from './gameMeta';
import { ruOf } from '@/i18n/ruContent';

const LANGS: Lang[] = ['uz', 'kaa', 'ru'];
/** Build an L by running the same template for each language. */
const each = (f: (lang: Lang) => string): L => ({ uz: f('uz'), kaa: f('kaa'), ru: f('ru') });
/** Text of an L in a language (Russian through the content dictionary). */
const T = (v: L, lang: Lang) => (lang === 'ru' ? ruOf(v) : v[lang]);
const x = (uz: string, kaa: string, ru: string): L => ({ uz, kaa, ru });
/** «text», unless the text already starts with a quotation mark */
const quo = (s: string) => (/^[«"“]/.test(s) ? s : `«${s}»`);

/* ── year helpers ── */
function yl(year: number, lang: Lang) {
  if (year < 0) return lang === 'uz' ? `mil. avv. ${-year}` : lang === 'ru' ? `${-year} г. до н. э.` : `b.e.sh. ${-year}`;
  return String(year);
}
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI', 'XXII', 'XXIII', 'XXIV', 'XXV', 'XXVI', 'XXVII', 'XXVIII', 'XXIX', 'XXX', 'XXXI', 'XXXII', 'XXXIII', 'XXXIV', 'XXXV'];
/** Signed century: 14 = XIV, −4 = IV BC. */
const centuryOf = (year: number) => (year > 0 ? Math.ceil(year / 100) : -Math.ceil(-year / 100));
function centuryLabel(c: number, lang: Lang) {
  const r = ROMAN[Math.abs(c)] ?? String(Math.abs(c));
  if (c < 0) return lang === 'uz' ? `mil. avv. ${r} asr` : lang === 'ru' ? `${r} век до н. э.` : `b.e.sh. ${r} ásir`;
  return lang === 'uz' ? `${r} asr` : lang === 'ru' ? `${r} век` : `${r} ásir`;
}
/** Range label; a and b are signed years with a < b and the same sign. */
function rangeLabel(a: number, b: number, lang: Lang) {
  if (a < 0) return lang === 'uz' ? `mil. avv. ${-a}–${-b}` : lang === 'ru' ? `${-a}–${-b} гг. до н. э.` : `b.e.sh. ${-a}–${-b}`;
  return lang === 'uz' ? `${a}–${b}-yillar` : lang === 'ru' ? `${a}–${b} гг.` : `${a}–${b}-jıllar`;
}

/* ── grade pools ── */
interface Ev extends HistEvent { topic: Topic }
interface Tm extends Term { topic: Topic }
function pool(grade: Grade) {
  const topics = TOPICS.filter((t) => t.grade === grade);
  const events: Ev[] = topics.flatMap((t) => t.events.map((e) => ({ ...e, topic: t })));
  const terms: Tm[] = topics.flatMap((t) => t.terms.map((e) => ({ ...e, topic: t })));
  const questions = topics.flatMap((t) => t.questions);
  const persons = personSets(grade).flatMap((s) => s.items);
  return { topics, events, terms, questions, persons };
}
const approx = (e: HistEvent) => /taxm/.test(e.text.uz);
/** n distinct items of `arr` other than index i (deterministic rotation). */
function others<T>(arr: T[], i: number, n: number, same: (a: T, b: T) => boolean = (a, b) => a === b): T[] {
  const out: T[] = [];
  for (let k = 1; k < arr.length * 2 && out.length < n; k++) {
    const c = arr[(i + k * 3) % arr.length];
    if (!same(c, arr[i]) && !out.some((o) => same(o, c))) out.push(c);
  }
  return out;
}
const sameL = (a: L, b: L) => a.uz === b.uz;
/** Put the right option at position `at` among the wrong ones. */
function place(right: L, wrong: L[], at: number): { options: L[]; answer: number } {
  const options = [...wrong];
  const answer = Math.min(at, options.length);
  options.splice(answer, 0, right);
  return { options, answer };
}
const q3 = (uz: string, kaa: string, ru: string) => (lang: Lang) => (lang === 'uz' ? uz : lang === 'kaa' ? kaa : ru);

/* ── builders ── */
function whoIsRight(p: ReturnType<typeof pool>): ChoiceItem[] {
  const out: ChoiceItem[] = [];
  p.persons.forEach((per, i) => {
    const other = p.persons[(i + 1) % p.persons.length];
    const fact = per.facts[per.facts.length - 1];
    if (!fact || !other || sameL(other.answer, per.answer)) return;
    out.push({
      q: each((lg) => `${q3('Kim haq? Bu fakt kim haqida', 'Kim haq? Bul fakt kim haqqında', 'Кто прав? О ком этот факт')(lg)}: ${quo(T(fact, lg))}`),
      ...place(per.answer, [other.answer], i % 2),
      explain: each((lg) => `${q3('To‘g‘ri javob', 'Durıs juwap', 'Правильный ответ')(lg)}: ${T(per.answer, lg)}.`),
    });
  });
  p.terms.forEach((t, i) => {
    const other = p.terms[(i + 4) % p.terms.length];
    if (sameL(other.def, t.def)) return;
    out.push({
      q: each((lg) => `${q3('Kim haq? «', 'Kim haq? «', 'Кто прав? Что означает «')(lg)}${T(t.term, lg)}${q3('» atamasi nimani anglatadi?', '» termini neni ańlatadı?', '»?')(lg)}`),
      ...place(t.def, [other.def], (i + 1) % 2),
      explain: each((lg) => `${T(t.term, lg)} — ${T(t.def, lg)}`),
    });
  });
  return out;
}

function oddOne(p: ReturnType<typeof pool>): ChoiceItem[] {
  const out: ChoiceItem[] = [];
  const n = p.topics.length;
  p.topics.forEach((t, i) => {
    const u = p.topics[(i + 1) % n];
    if (u === t) return;
    const prompt = each((lg) => q3('Qaysi biri ortiqcha?', 'Qaysısı artıqsha?', 'Что здесь лишнее?')(lg));
    const why = (odd: L) => each((lg) => `«${T(odd, lg)}» — ${q3('boshqa mavzuga oid', 'basqa temaǵa tiyisli', 'из другой темы')(lg)}: «${T(u.title, lg)}». ${q3('Qolganlari', 'Qalǵanları', 'Остальные')(lg)} — «${T(t.title, lg)}».`);
    if (t.terms.length >= 3 && u.terms.length) {
      const odd = u.terms[i % u.terms.length].term;
      out.push({ q: prompt, ...place(odd, t.terms.slice(0, 3).map((x) => x.term), i % 4), explain: why(odd) });
    }
    if (t.events.length >= 3 && u.events.length) {
      const odd = u.events[(i + 1) % u.events.length].text;
      out.push({ q: prompt, ...place(odd, t.events.slice(0, 3).map((x) => x.text), (i + 2) % 4), explain: why(odd) });
    }
  });
  return out;
}

function causeEffect(grade: Grade): ChoiceItem[] {
  return CAUSES.filter((c) => inGrade(c.g, grade)).map((c, i) => {
    const askCause = i % 2 === 0;
    return {
      q: askCause ? x('Qaysi biri SABAB?', 'Qaysısı SEBEP?', 'Что здесь ПРИЧИНА?') : x('Qaysi biri NATIJA?', 'Qaysısı NÁTIYJE?', 'Что здесь СЛЕДСТВИЕ?'),
      options: [c.cause, c.effect],
      answer: askCause ? 0 : 1,
      explain: each((lg) => `${q3('Sabab', 'Sebep', 'Причина')(lg)}: ${T(c.cause, lg)} → ${q3('Natija', 'Nátiyje', 'Следствие')(lg)}: ${T(c.effect, lg)}.`),
    };
  });
}

function whichFirst(p: ReturnType<typeof pool>): ChoiceItem[] {
  const ev = p.events, n = ev.length, out: ChoiceItem[] = [], seen = new Set<string>();
  for (let i = 0; i < n && out.length < 12; i++) {
    const a = ev[i], b = ev[(i * 5 + 3) % n];
    const key = [a.text.uz, b.text.uz].sort().join('|');
    if (a === b || a.year === b.year || seen.has(key)) continue;
    seen.add(key);
    out.push({
      q: x('Qaysi voqea oldinroq sodir bo‘lgan?', 'Qaysı waqıya aldınıraq júz bergen?', 'Какое событие произошло раньше?'),
      options: [a.text, b.text], answer: a.year < b.year ? 0 : 1,
      explain: each((lg) => `${yl(a.year, lg)} — ${T(a.text, lg)}; ${yl(b.year, lg)} — ${T(b.text, lg)}.`),
    });
  }
  return out;
}

function flashFacts(p: ReturnType<typeof pool>): Statement[] {
  return p.terms.map((t, i) => {
    const isTrue = i % 3 !== 1;
    const def = isTrue ? t.def : p.terms[(i + 2) % p.terms.length].def;
    return {
      text: each((lg) => `${T(t.term, lg)} — ${T(def, lg)}`),
      isTrue: isTrue || sameL(def, t.def),
      explain: each((lg) => `${isTrue ? q3('To‘g‘ri', 'Durıs', 'Верно')(lg) : q3('Afsona. Aslida', 'Ápsana. Shın mánisinde', 'Миф. На самом деле')(lg)}: ${T(t.term, lg)} — ${T(t.def, lg)}.`),
    };
  });
}

const evQ = (e: HistEvent, uz: string, kaa: string, ru: string) => each((lg) => `${quo(T(e.text, lg))} — ${q3(uz, kaa, ru)(lg)}`);
const when = (e: HistEvent) => each((lg) => `${yl(e.year, lg)} — ${T(e.text, lg)}`);

function yearRange(p: ReturnType<typeof pool>): ChoiceItem[] {
  return p.events.map((e, i) => {
    const y = Math.abs(e.year);
    const w = e.year < 0 ? (y >= 2000 ? 500 : 100) : y >= 1500 ? 25 : y >= 500 ? 50 : 100;
    const k = Math.floor((y - 1) / w);
    const off = Math.min(i % 4, k);
    const buckets = [0, 1, 2, 3].map((j) => k - off + j);
    // chronological order: AD ascending, BC = larger numbers first
    const ranges = buckets.map((b) => (e.year > 0 ? [b * w + 1, (b + 1) * w] : [-(b + 1) * w, -(b * w + 1)]));
    if (e.year < 0) ranges.reverse();
    const options = ranges.map(([a, b]) => each((lg) => rangeLabel(a, b, lg)));
    const answer = ranges.findIndex(([a, b]) => e.year >= a && e.year <= b);
    return { q: evQ(e, 'qaysi yillar oralig‘ida?', 'qaysı jıllar aralıǵında?', 'в каком промежутке лет?'), options, answer, ordered: true, explain: when(e) };
  });
}

function dateDuel(p: ReturnType<typeof pool>, limit = 99): ChoiceItem[] {
  return p.events.filter((e) => !approx(e)).slice(0, limit).map((e, i) => {
    const y = Math.abs(e.year);
    const d = y >= 1800 ? 2 : y >= 1000 ? 10 : y >= 300 ? 25 : 50;
    const offs = [[-1, 0, 1, 2], [-2, -1, 0, 1], [0, 1, 2, 3], [-3, -2, -1, 0]][i % 4];
    let years = offs.map((o) => e.year + o * d * (e.year < 0 ? -1 : 1));
    years = years.map((v) => (e.year > 0 ? Math.max(1, Math.min(2026, v)) : Math.min(-1, v)));
    years = [...new Set(years)].sort((a, b) => a - b);
    return {
      q: evQ(e, 'aniq qaysi yilda?', 'anıq qaysı jılı?', 'в каком именно году?'),
      options: years.map((v) => each((lg) => yl(v, lg))), answer: years.indexOf(e.year), ordered: true, explain: when(e),
    };
  });
}

function centuries(p: ReturnType<typeof pool>): ChoiceItem[] {
  return p.events.map((e, i) => {
    const c = centuryOf(e.year), a = Math.abs(c);
    const start = Math.max(1, a - (i % 4));
    // four consecutive centuries of the same era, in chronological order
    const cs = [0, 1, 2, 3].map((j) => (c > 0 ? start + j : -(start + j))).sort((p1, p2) => p1 - p2);
    return {
      q: evQ(e, 'qaysi asrda?', 'qaysı ásirde?', 'в каком веке?'),
      options: cs.map((v) => each((lg) => centuryLabel(v, lg))), answer: cs.indexOf(c), ordered: true, explain: when(e),
    };
  });
}

function brokenChrono(p: ReturnType<typeof pool>): ChoiceItem[] {
  const seen = new Set<number>();
  const sorted = [...p.events].sort((a, b) => a.year - b.year).filter((e) => (seen.has(e.year) ? false : (seen.add(e.year), true)));
  const out: ChoiceItem[] = [];
  for (let s = 0, w = 0; s + 4 <= sorted.length; s += 2, w++) {
    const four = sorted.slice(s, s + 4);
    const bad = w % 4;
    const span = Math.max(10, Math.round((four[3].year - four[0].year) / 3));
    let fake = bad < 3 ? four[3].year + span : four[0].year - span;
    if (fake === 0) fake = 1;
    if (four[bad].year > 0 && fake <= 0) fake = four[3].year + span;
    const shown = four.map((e, j) => (j === bad ? fake : e.year));
    out.push({
      q: x('Qaysi sana o‘zgartirilgan?', 'Qaysı sáne ózgertilgen?', 'Какая дата изменена?'),
      options: four.map((e, j) => each((lg) => `${yl(shown[j], lg)} — ${T(e.text, lg)}`)), answer: bad, ordered: true,
      explain: each((lg) => `${q3('Aslida', 'Shın mánisinde', 'На самом деле')(lg)}: ${yl(four[bad].year, lg)} — ${T(four[bad].text, lg)}.`),
    });
  }
  return out;
}

function eraKey(p: ReturnType<typeof pool>, grade: Grade): ChoiceItem[] {
  let titles = p.topics.map((t) => t.title);
  if (titles.length < 4) titles = [...titles, ...TOPICS.filter((t) => t.grade === (grade === 11 ? 10 : grade + 1)).map((t) => t.title)].slice(0, 4);
  return p.events.map((e) => ({
    q: evQ(e, 'qaysi mavzu yoki davrga tegishli?', 'qaysı tema yamasa dáwirge tiyisli?', 'к какой теме или эпохе относится?'),
    options: titles, answer: titles.findIndex((t) => sameL(t, e.topic.title)), explain: when(e),
  }));
}

function personPairs(p: ReturnType<typeof pool>): Term[] {
  return p.persons.filter((x) => x.facts.length).map((per) => ({ term: per.answer, def: per.facts[per.facts.length - 1] }));
}

function nicknames(grade: Grade): ChoiceItem[] {
  const items = NICKNAMES.filter((n) => inGrade(n.g, grade));
  const persons = items.filter((n) => !n.d).map((n) => n.a);
  const wider = NICKNAMES.filter((n) => !n.d).map((n) => n.a);
  return items.map((n, i) => {
    const wrong = n.d ?? others([n.a, ...persons.filter((a) => !sameL(a, n.a)), ...wider.filter((a) => !sameL(a, n.a))], 0, 3, sameL);
    return { q: n.q, ...place(n.a, wrong, i % 4), explain: n.note };
  });
}

function termDefs(p: ReturnType<typeof pool>): ChoiceItem[] {
  const defs = p.terms.map((t) => t.def);
  return p.terms.map((t, i) => ({
    q: each((lg) => `«${T(t.term, lg)}» — ${q3('bu nima?', 'bul ne?', 'что это?')(lg)}`),
    ...place(t.def, others(defs, i, 3, sameL), i % 4),
  }));
}

function monuments(grade: Grade): ChoiceItem[] {
  const places = [...new Map(MONUMENTS.map((m) => [m.place.uz, m.place])).values()];
  return MONUMENTS.filter((m) => inGrade(m.g, grade)).map((m, i) => {
    const pi = places.findIndex((pl) => sameL(pl, m.place));
    return {
      q: each((lg) => `«${T(m.name, lg)}» ${q3('qayerda joylashgan?', 'qay jerde jaylasqan?', '— где находится?')(lg)}`),
      ...place(m.place, others(places, pi, 3, sameL), i % 4), explain: m.note,
    };
  });
}

function neighbors(grade: Grade): ChoiceItem[] {
  return NEIGHBORS.filter((n) => inGrade(n.g, grade)).map((n, i) => {
    if (n.ordered) {
      const opts = [n.a, ...n.d].sort((a, b) => parseInt(a.uz, 10) - parseInt(b.uz, 10));
      return { q: n.q, options: opts, answer: opts.indexOf(n.a), ordered: true, explain: n.note };
    }
    return { q: n.q, ...place(n.a, n.d, i % 4), explain: n.note };
  });
}

const DIR = {
  n: ['shimolda', 'arqada', 'севернее'], s: ['janubda', 'qublada', 'южнее'], e: ['sharqda', 'shıǵısta', 'восточнее'], w: ['g‘arbda', 'batısta', 'западнее'],
} as const;
/** City-position statements, checked against the coordinates. */
function cityFacts(): Statement[] {
  const C = (id: string) => CITIES.find((c) => c.id === id)!;
  const pairs: [string, string, keyof typeof DIR][] = [
    ['nukus', 'samarkand', 'n'], ['termez', 'tashkent', 'n'], ['khiva', 'bukhara', 'w'], ['andijan', 'kokand', 'w'],
    ['moynaq', 'nukus', 'n'], ['samarkand', 'bukhara', 'e'], ['tashkent', 'kokand', 's'], ['shahrisabz', 'samarkand', 's'],
  ];
  return pairs.map(([a, b, d]) => {
    const A = C(a), B = C(b);
    const isTrue = d === 'n' ? A.lat > B.lat : d === 's' ? A.lat < B.lat : d === 'e' ? A.lon > B.lon : A.lon < B.lon;
    const li = (lg: Lang) => LANGS.indexOf(lg);
    return {
      text: each((lg) => (lg === 'uz' ? `${T(A.name, lg)} shahri ${T(B.name, lg)} shahridan ${DIR[d][0]} joylashgan.`
        : lg === 'kaa' ? `${T(A.name, lg)} qalası ${T(B.name, lg)} qalasınan ${DIR[d][1]} jaylasqan.`
          : `${T(A.name, lg)} расположен ${DIR[d][2]} города ${T(B.name, lg)}.`)),
      isTrue,
      explain: each((lg) => `${isTrue ? q3('To‘g‘ri', 'Durıs', 'Верно')(lg) : q3('Afsona', 'Ápsana', 'Миф')(lg)}: ${T(A.name, lg)} — ${A.lat.toFixed(1)}° ${['sh.k.', 'a.k.', 'с. ш.'][li(lg)]}, ${A.lon.toFixed(1)}° ${['sh.u.', 'sh.u.', 'в. д.'][li(lg)]}; ${T(B.name, lg)} — ${B.lat.toFixed(1)}°, ${B.lon.toFixed(1)}°.`),
    };
  });
}

function threeHints(p: ReturnType<typeof pool>): PersonItem[] {
  const words = p.terms.filter((t) => t.term.uz.replace(/[^\p{L}]/gu, '').length >= 3);
  return words.map((t, i) => {
    const letters = (lg: Lang) => [...T(t.term, lg).replace(/[‘’'ʻ`ʼ]/g, '')].filter((c) => /\p{L}/u.test(c));
    return {
      answer: t.term,
      facts: [
        each((lg) => `${q3('Bu so‘z mavzuga oid', 'Bul sóz temaǵa tiyisli', 'Это слово из темы')(lg)}: «${T(t.topic.title, lg)}».`),
        each((lg) => `${q3('Harflar soni', 'Háripler sanı', 'Букв')(lg)}: ${letters(lg).length}; ${q3('birinchi harf', 'birinshi hárip', 'первая буква')(lg)} — «${letters(lg)[0]?.toUpperCase() ?? ''}».`),
        t.def,
      ],
      distractors: others(words.map((w) => w.term), i, 3, sameL),
    };
  });
}

const SHIFTS = [27, -45, 112, -64, 38, -19];
function fixText(p: ReturnType<typeof pool>): ChoiceItem[] {
  const out: ChoiceItem[] = [];
  p.topics.forEach((t, i) => {
    if (t.events.length < 3) return;
    for (const v of [0, 1]) {
      const bad = (i + v) % 3;
      const e = t.events[bad];
      let fake = e.year + SHIFTS[(i * 2 + v) % SHIFTS.length] * (Math.abs(e.year) < 300 ? 2 : 1);
      if (fake === 0 || Math.sign(fake) !== Math.sign(e.year)) fake = e.year + (e.year > 0 ? 40 : -40);
      out.push({
        q: each((lg) => `${q3('Matn', 'Tekst', 'Текст')(lg)} «${T(t.title, lg)}»: ${q3('bitta sana xato. Qaysi gapda?', 'bir sáne qáte. Qaysı gápte?', 'одна дата неверна. В каком предложении?')(lg)}`),
        options: t.events.slice(0, 3).map((ev, j) => each((lg) => `${yl(j === bad ? fake : ev.year, lg)} — ${T(ev.text, lg)}.`)),
        answer: bad, ordered: true,
        explain: each((lg) => `${q3('To‘g‘risi', 'Durısı', 'Правильно')(lg)}: ${yl(e.year, lg)} — ${T(e.text, lg)}.`),
      });
    }
  });
  return out;
}

const mcq = (p: ReturnType<typeof pool>): ChoiceItem[] => p.questions.map((m) => ({ q: m.q, options: m.options, answer: m.answer }));
/** Interleave several lists so a mixed pool starts varied. */
function mix(...lists: ChoiceItem[][]): ChoiceItem[] {
  const out: ChoiceItem[] = [];
  for (let i = 0; lists.some((l) => i < l.length); i++) for (const l of lists) if (l[i]) out.push(l[i]);
  return out;
}

/** Content fields for one v4 game of a grade. */
export function v4Content(kind: string, grade: Grade): Partial<Resource> {
  const p = pool(grade);
  switch (kind) {
    case 'whoisright': return { rounds: whoIsRight(p) };
    case 'oddone': return { rounds: oddOne(p) };
    case 'causeeffect': return { rounds: causeEffect(grade) };
    case 'whichfirst': return { rounds: whichFirst(p) };
    case 'flashfact': return { statements: flashFacts(p) };
    case 'yearrange': return { rounds: yearRange(p) };
    case 'dateduel': return { rounds: dateDuel(p) };
    case 'centuries': return { rounds: centuries(p) };
    case 'brokenchrono': return { rounds: brokenChrono(p) };
    case 'erakey': return { rounds: eraKey(p, grade) };
    case 'matching': return { terms: personPairs(p) };
    case 'nickname': return { rounds: nicknames(grade) };
    case 'termdef': return { rounds: termDefs(p) };
    case 'map': return { mapQuestions: MAP_QUESTIONS.map((m): MapQuestion => ({ ...m })) };
    case 'route': return { routes: ROUTES.filter((r) => inGrade(r.g, grade)).map((r): RouteItem => ({ title: r.title, stops: r.stops, note: r.note })) };
    case 'monument': return { rounds: monuments(grade) };
    case 'neighbors': return { rounds: neighbors(grade) };
    case 'mapfact': return { statements: [...MAP_FACTS.filter((f) => inGrade(f.g, grade)).map(({ text, isTrue, explain }) => ({ text, isTrue, explain })), ...cityFacts()] };
    case 'blitz': return { rounds: mix(mcq(p), termDefs(p), centuries(p), nicknames(grade)) };
    case 'auction': return { rounds: mix(mcq(p), nicknames(grade), monuments(grade), termDefs(p)) };
    case 'threehints': return { persons: threeHints(p) };
    case 'fixtext': return { rounds: fixText(p) };
    case 'chain': return { rounds: mix(termDefs(p), mcq(p), whichFirst(p), centuries(p)) };
    case 'superfinal': return { rounds: mix(dateDuel(p, 6), mcq(p), causeEffect(grade).slice(0, 4), brokenChrono(p).slice(0, 3)) };
    default: return {};
  }
}

/** Kinds that get one built-in material per grade in v4 (the 6 older kinds keep their own sets). */
export const V4_KINDS = [
  'whoisright', 'oddone', 'causeeffect', 'whichfirst', 'flashfact',
  'yearrange', 'dateduel', 'centuries', 'brokenchrono', 'erakey',
  'matching', 'nickname', 'termdef',
  'map', 'route', 'monument', 'neighbors', 'mapfact',
  'blitz', 'auction', 'threehints', 'fixtext', 'chain', 'superfinal',
] as const;
export const isV4Game = (id: string) => id.startsWith('game-v4-');

export function v4Games(): Resource[] {
  return GRADES.flatMap((grade) => V4_KINDS.map((kind): Resource => {
    const meta = META[kind];
    return {
      id: `game-v4-${kind}-${grade}`, type: 'game', game: kind, grade, track: 'general', builtin: true,
      title: meta.title, description: meta.rules, tags: [CATEGORY_LABEL[meta.cat]],
      ...v4Content(kind, grade),
    };
  }));
}

