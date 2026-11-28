import { TOPICS } from './topics';
import { ERAS, MAP_QUESTIONS } from './games';
import { personSets, quoteSets, type SetKey } from './classroomGames';
import {
  GRADES, hasTracks, l, type Grade, type HistEvent, type L, type LessonStage, type MCQ, type Resource, type Statement, type Topic, type Track, type WordItem,
} from './types';

const tagFor: Record<Track, L> = {
  general: l('Umumiy tarix', 'Ulıwma tariyx'),
  uzbekistan: l('O‘zbekiston tarixi', 'Ózbekstan tariyxı'),
  world: l('Jahon tarixi', 'Dúnya tariyxı'),
};

export function yearLabel(year: number, lang: 'uz' | 'kaa') {
  if (year < 0) return lang === 'uz' ? `mil. avv. ${-year}` : `b.e.sh. ${-year}`;
  return String(year);
}
export const eraOf = (e?: HistEvent): L | undefined => (e ? l(yearLabel(e.year, 'uz'), yearLabel(e.year, 'kaa')) : undefined);

/* ── Default lesson-plan texts (also used as a template for new lesson plans) ── */
export const DEFAULT_NOTES = l(
  'Darsni xarita va vaqt chizig‘i bilan boshlang. Asosiy sanalarni doskaga yozib, mavzu oxirida «Vaqt chizig‘i» o‘yini orqali mustahkamlang. Guruh ishida har bir guruhga bitta tayanch tushunchani tushuntirib berish vazifasini bering.',
  'Sabaqtı karta hám waqıt sızıǵı menen baslań. Tiykarǵı sánelerdi taxtaǵa jazıp, tema aqırında «Waqıt sızıǵı» oyını arqalı bekkemleń. Topar jumısında hár bir toparǵa bir tayanısh túsinikti túsindirip beriw tapsırmasın beriń.',
);
export const DEFAULT_HOMEWORK = l(
  'Mavzuni o‘qish, 3 ta muhim sanani vaqt chizig‘iga joylashtirish va qisqa esse (5–7 gap) yozish.',
  'Temanı oqıw, 3 áhmiyetli sáneni waqıt sızıǵına jaylastırıw hám qısqa esse (5–7 gáp) jazıw.',
);
export const DEFAULT_EQUIPMENT = l(
  'Tarixiy xarita, proyektor, taqdimot, tarqatma kartochkalar',
  'Tariyxıy karta, proektor, prezentaciya, tarqatpa kartochkalar',
);
const join = (items: L[], sep: string): L => l(items.map((x) => x.uz).join(sep), items.map((x) => x.kaa).join(sep));

export function defaultStages(t?: Topic): LessonStage[] {
  const blank = l('', '');
  return [
    { title: l('Tashkiliy qism', 'Shólkemlestiriw bólimi'), min: 2, text: l('Salomlashish, davomatni aniqlash, darsga tayyorgarlik', 'Sálemlesiw, qatnasıwdı anıqlaw, sabaqqa tayarlıq') },
    { title: l('Uy vazifasini tekshirish', 'Úy tapsırmasın tekseriw'), min: 5, text: l('Savol-javob, o‘tgan mavzu bo‘yicha qisqa so‘rov', 'Soraw-juwap, ótken tema boyınsha qısqa soraw') },
    { title: l('Yangi mavzu bayoni', 'Jańa temanı túsindiriw'), min: 18, text: t ? join(t.points, ' · ') : blank },
    { title: l('Mustahkamlash (guruhlarda ishlash)', 'Bekkemlew (toparlarda islew)'), min: 12, text: t ? join(t.terms.map((x) => x.term), ', ') : blank },
    { title: l('Baholash va yakun', 'Bahalaw hám juwmaq'), min: 5, text: t ? join(t.questions.map((x) => x.q), ' ') : blank },
    { title: l('Uyga vazifa', 'Úyge tapsırma'), min: 3, text: DEFAULT_HOMEWORK },
  ];
}

/** Build "which definition matches this term" questions from a topic's glossary. */
function termQuestions(topic: Topic, pool: Topic[]): MCQ[] {
  const allTerms = pool.flatMap((t) => t.terms);
  return topic.terms.map((term, i) => {
    const distractors = allTerms.filter((x) => x.term.uz !== term.term.uz).slice(i * 2, i * 2 + 3);
    while (distractors.length < 3) distractors.push(allTerms[(distractors.length + 5) % allTerms.length]);
    const answer = (i + topic.grade) % 4;
    const options = [...distractors.map((d) => d.def)];
    options.splice(answer, 0, term.def);
    return {
      q: l(`«${term.term.uz}» tushunchasining to‘g‘ri ta’rifini toping`, `«${term.term.kaa}» túsiniginiń durıs anıqlamasın tabıń`),
      options,
      answer,
    };
  });
}

function slidesFor(t: Topic): Resource['slides'] {
  return [
    { title: t.title, bullets: [t.summary] },
    { title: l('Dars rejasi', 'Sabaq rejesi'), bullets: t.points },
    { title: l('Muhim sanalar', 'Áhmiyetli sáneler'), bullets: t.events.map((e) => l(`${yearLabel(e.year, 'uz')} — ${e.text.uz}`, `${yearLabel(e.year, 'kaa')} — ${e.text.kaa}`)) },
    { title: l('Tayanch tushunchalar', 'Tayanısh túsinikler'), bullets: t.terms.map((x) => l(`${x.term.uz} — ${x.def.uz}`, `${x.term.kaa} — ${x.def.kaa}`)) },
    ...t.points.slice(0, 2).map((pt, i) => ({
      title: l(`Asosiy g‘oya ${i + 1}`, `Tiykarǵı ideya ${i + 1}`),
      bullets: [pt, l('Manba bilan ishlash: matndan dalil toping', 'Derek penen islew: tekstten dálil tabıń')],
    })),
    { title: l('Muhokama uchun savollar', 'Talqılaw ushın sorawlar'), bullets: t.questions.map((x) => x.q) },
    { title: l('Xulosa', 'Juwmaq'), bullets: [t.summary, l('Uyga vazifa: mavzu bo‘yicha vaqt chizig‘i tuzing', 'Úyge tapsırma: tema boyınsha waqıt sızıǵın dúziń')] },
  ];
}

function buildTopicResources(t: Topic): Resource[] {
  const pool = TOPICS.filter((x) => x.grade === t.grade);
  const base = { grade: t.grade, track: t.track, topicId: t.id, builtin: true, era: eraOf(t.events[0]) };
  const tags = [tagFor[t.track], ...t.terms.slice(0, 2).map((x) => x.term)];
  return [
    {
      ...base, id: `lesson-${t.id}`, type: 'lesson', title: t.title, description: t.summary, tags,
      objectives: [
        l(`O‘quvchilar «${t.title.uz}» mavzusidagi asosiy voqea va sanalarni biladi`, `Oqıwshılar «${t.title.kaa}» temasındaǵı tiykarǵı waqıyalar hám sánelerdi biledi`),
        l('Tarixiy manbalar asosida sabab-oqibat bog‘liqliklarini tahlil qiladi', 'Tariyxıy deregler tiykarında sebep-aqıbet baylanısların analizleydi'),
        l('Tayanch tushunchalarni o‘z so‘zlari bilan izohlaydi', 'Tayanısh túsiniklerdi óz sózleri menen túsindiredi'),
        l('Milliy va umuminsoniy merosga hurmat tuyg‘usi shakllanadi', 'Milliy hám ulıwma insaniy mieraske húrmet sezimi qáliplesedi'),
      ],
      stages: defaultStages(t), notes: DEFAULT_NOTES, homework: DEFAULT_HOMEWORK, equipment: DEFAULT_EQUIPMENT,
      events: t.events, terms: t.terms,
    },
    { ...base, id: `slides-${t.id}`, type: 'slides', title: t.title, description: t.summary, tags, slides: slidesFor(t) },
    {
      ...base, id: `video-${t.id}`, type: 'video', title: t.title, durationMin: t.videoMin, tags, events: t.events,
      description: l(`Videodars: ${t.summary.uz}`, `Videosabaq: ${t.summary.kaa}`),
    },
    {
      ...base, id: `quiz-${t.id}`, type: 'quiz', title: t.title, tags,
      description: l('Bir javobli savollar va voqealarni xronologik tartiblash', 'Bir juwaplı sorawlar hám waqıyalardı xronologiyalıq tártiplew'),
      quiz: { mcq: [...t.questions, ...termQuestions(t, pool)], chrono: t.events },
    },
  ];
}

function gameResources(grade: Grade): Resource[] {
  const tracks: Track[] = hasTracks(grade) ? ['uzbekistan', 'world'] : ['general'];
  const out: Resource[] = [];
  for (const track of tracks) {
    const topics = TOPICS.filter((x) => x.grade === grade && (x.track === track || track === 'general'));
    const events = topics.flatMap((x) => x.events);
    const suffix = track === 'general' ? l('', '') : l(` — ${tagFor[track].uz}`, ` — ${tagFor[track].kaa}`);
    const common = { grade, track, builtin: true, type: 'game' as const };
    out.push(
      {
        ...common, id: `game-timeline-${grade}-${track}`, game: 'timeline', events, era: eraOf([...events].sort((a, b) => a.year - b.year)[0]),
        title: l(`Vaqt chizig‘i quruvchisi${suffix.uz}`, `Waqıt sızıǵın dúziwshi${suffix.kaa}`),
        description: l('Voqealarni sudrab, to‘g‘ri xronologik tartibda joylashtiring.', 'Waqıyalardı súyrep, durıs xronologiyalıq tártipte jaylastırıń.'),
        tags: [tagFor[track], l('Drag & drop', 'Drag & drop')],
      },
      {
        ...common, id: `game-matching-${grade}-${track}`, game: 'matching', terms: topics.flatMap((x) => x.terms),
        title: l(`Shaxs va atama juftliklari${suffix.uz}`, `Tulǵa hám termin jupları${suffix.kaa}`),
        description: l('Kartochkalarni ochib, atamani ta’rifi bilan juftlang.', 'Kartochkalardı ashıp, termindi anıqlaması menen juplań.'),
        tags: [tagFor[track], l('Xotira o‘yini', 'Yad oyını')],
      },
    );
  }
  out.push({
    id: `game-era-${grade}`, type: 'game', game: 'era', grade, track: 'general', builtin: true,
    eras: ERAS.filter((e) => e.minGrade <= grade).map(({ id, name, period, clues }) => ({ id, name, period, clues })),
    mapQuestions: MAP_QUESTIONS,
    title: l('Xarita va davr viktorinasi', 'Karta hám dáwir viktorinası'),
    description: l('Belgilar bo‘yicha saltanatni aniqlang va xaritada shaharni toping.', 'Belgiler boyınsha saltanattı anıqlań hám kartada qalanı tabıń.'),
    tags: [l('Xarita', 'Karta'), l('Viktorina', 'Viktorina')],
  });
  return out;
}

function finalQuizzes(grade: Grade): Resource[] {
  const tracks: Track[] = hasTracks(grade) ? ['uzbekistan', 'world'] : ['general'];
  return tracks.map((track) => {
    const ts = TOPICS.filter((t) => t.grade === grade && t.track === track);
    const events = ts.flatMap((t) => t.events).sort((a, b) => a.year - b.year);
    const pick = events.filter((_, i) => i % Math.ceil(events.length / 5 || 1) === 0).slice(0, 5);
    return {
      id: `quiz-final-${grade}-${track}`, type: 'quiz' as const, grade, track, builtin: true, era: eraOf(events[0]),
      title: l(`${grade}-sinf: yakuniy nazorat testi${track === 'general' ? '' : ` (${tagFor[track].uz})`}`,
        `${grade}-klass: juwmaqlawshı qadaǵalaw testi${track === 'general' ? '' : ` (${tagFor[track].kaa})`}`),
      description: l('Sinfdagi barcha mavzular bo‘yicha umumlashtiruvchi test', 'Klasstaǵı barlıq temalar boyınsha ulıwmalastırıwshı test'),
      tags: [tagFor[track], l('Yakuniy', 'Juwmaqlawshı')],
      quiz: { mcq: ts.flatMap((t) => t.questions), chrono: pick },
    };
  });
}


/* ── Projector games: "Kim menman?", duel, chest, source ── */
const SHIFTS = [27, -45, 112, -64, 38, -19];
/** True/false statements from real events; every other one gets a shifted (wrong) year. */
export function statementsFrom(events: HistEvent[]): Statement[] {
  return events.slice(0, 8).map((e, i) => {
    const isTrue = i % 3 !== 1 && i % 5 !== 3;
    let fake = e.year + SHIFTS[i % SHIFTS.length] * (Math.abs(e.year) < 300 ? 2 : 1);
    if (fake === 0 || Math.sign(fake) !== Math.sign(e.year) && e.year > 0) fake = e.year + 50;
    const y = isTrue ? e.year : fake;
    return {
      text: l(`${yearLabel(y, 'uz')} — ${e.text.uz}`, `${yearLabel(y, 'kaa')} — ${e.text.kaa}`),
      isTrue,
      explain: isTrue
        ? l(`To‘g‘ri: bu voqea ${yearLabel(e.year, 'uz')}-yilda sodir bo‘lgan.`, `Durıs: bul waqıya ${yearLabel(e.year, 'kaa')}-jılı júz bergen.`)
        : l(`Afsona: aslida bu voqea ${yearLabel(e.year, 'uz')}-yilda sodir bo‘lgan.`, `Ápsana: shın mánisinde bul waqıya ${yearLabel(e.year, 'kaa')}-jılı júz bergen.`),
    };
  });
}
/** Chest words: glossary terms (short enough to guess letter by letter). */
const wordsFrom = (topics: Topic[]): WordItem[] =>
  topics.flatMap((t) => t.terms).filter((x) => x.term.uz.replace(/[^\p{L}]/gu, '').length <= 16).slice(0, 8).map((x) => ({ answer: x.term, clue: x.def }));

const setLabel = (set: SetKey): L =>
  set === 'a' ? l(' — 1-to‘plam', ' — 1-toplam') : set === 'b' ? l(' — 2-to‘plam', ' — 2-toplam') : l(` — ${tagFor[set].uz}`, ` — ${tagFor[set].kaa}`);
const setTrack = (set: SetKey): Track => (set === 'a' || set === 'b' ? 'general' : set);
/** Topics behind a set: tracks map to their topics; 5–6 grades split topics in halves. */
function setTopics(grade: Grade, set: SetKey) {
  const ts = TOPICS.filter((t) => t.grade === grade);
  if (set === 'a') return ts.slice(0, Math.ceil(ts.length / 2));
  if (set === 'b') return ts.slice(Math.ceil(ts.length / 2));
  return ts.filter((t) => t.track === set);
}

function classroomGames(grade: Grade): Resource[] {
  const sets: SetKey[] = hasTracks(grade) ? ['uzbekistan', 'world'] : ['a', 'b'];
  const persons = personSets(grade), quotes = quoteSets(grade);
  return sets.flatMap((set) => {
    const sfx = setLabel(set);
    const common = { grade, track: setTrack(set), builtin: true, type: 'game' as const };
    const topics = setTopics(grade, set);
    const out: Resource[] = [
      {
        ...common, id: `game-whoami-${grade}-${set}`, game: 'whoami', persons: persons.find((p) => p.set === set)?.items ?? [],
        title: l(`«Kim menman?» — tarixiy shaxs detektivi${sfx.uz}`, `«Men kim?» — tariyxıy tulǵa detektivi${sfx.kaa}`),
        description: l('Faktlar birin-ketin ochiladi: qanchalik tez topsangiz, shunchalik ko‘p ball (100 → 25).', 'Faktler birim-birim ashıladı: qanshelli tez tapsańız, sonshelli kóp ball (100 → 25).'),
        tags: [tagFor[common.track], l('Detektiv', 'Detektiv')],
      },
      {
        ...common, id: `game-truefalse-${grade}-${set}`, game: 'truefalse', statements: statementsFrom(topics.flatMap((t) => t.events)),
        title: l(`«Haqiqatmi yoki Afsona?» — tezkor duel${sfx.uz}`, `«Haqıyqatpa yamasa Ápsana?» — tez duel${sfx.kaa}`),
        description: l('Ikki jamoa 15 soniyada «Haqiqat» yoki «Afsona»ni tanlaydi; har savoldan so‘ng izoh.', 'Eki topar 15 sekundta «Haqıyqat» yamasa «Ápsana»nı tańlaydı; hár sorawdan keyin túsinik.'),
        tags: [tagFor[common.track], l('Duel', 'Duel')],
      },
      {
        ...common, id: `game-chest-${grade}-${set}`, game: 'chest', words: wordsFrom(topics),
        title: l(`«Tarixiy Sandiq» — atamani top${sfx.uz}`, `«Tariyxıy Sandıq» — termindi tap${sfx.kaa}`),
        description: l('Ta’rifga qarab atamani harfma-harf toping va sandiq qulfini oching. 6 ta urinish.', 'Anıqlamaǵa qarap termindi hárip-hárip tabıń hám sandıq qulpın ashıń. 6 urınıs.'),
        tags: [tagFor[common.track], l('So‘z o‘yini', 'Sóz oyını')],
      },
      {
        ...common, id: `game-source-${grade}-${set}`, game: 'source', quotes: quotes.find((q) => q.set === set)?.items ?? [],
        title: l(`«Manba egasini top!»${sfx.uz}`, `«Derektiń iyesin tap!»${sfx.kaa}`),
        description: l('Iqtibos, farmon yoki asardan parcha: muallifi yoki davrini toping.', 'Citata, pármen yamasa shıǵarmadan úzindi: avtorın yamasa dáwirin tabıń.'),
        tags: [tagFor[common.track], l('Manbashunoslik', 'Derektanıw')],
      },
    ];
    return out;
  });
}

/** Ids of the projector games added in database version 3 (used to migrate older saved databases). */
export const isV3Game = (id: string) => /^game-(whoami|truefalse|chest|source)-/.test(id);

/** Fresh copy of the shipped template materials (deep-cloned so edits never touch the originals). */
export function builtinResources(): Resource[] {
  const list: Resource[] = [
    ...TOPICS.flatMap(buildTopicResources),
    ...GRADES.flatMap(finalQuizzes),
    ...GRADES.flatMap(gameResources),
    ...GRADES.flatMap(classroomGames),
  ];
  return JSON.parse(JSON.stringify(list));
}

/** Track filter: "general" resources (e.g. map quiz) show under every track. */
export function matchesTrack(r: Resource, filter: Track | 'all') {
  return filter === 'all' || r.track === filter || r.track === 'general';
}

const FOLD: Record<string, string> = { á: 'a', ó: 'o', ú: 'u', ı: 'i', ǵ: 'g', ń: 'n', ʻ: '', '‘': '', '’': '', "'": '', 'ʼ': '', '`': '' };
export function normalize(s: string) {
  return s.toLowerCase().replace(/[áóúıǵńʻ‘’'ʼ`]/g, (c) => FOLD[c] ?? c).normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Search haystack built from the material's own content, in both languages. */
export function haystack(r: Resource) {
  const parts: string[] = [];
  const add = (x?: L) => { if (x) parts.push(x.uz, x.kaa); };
  add(r.title); add(r.description); add(r.era); r.tags.forEach(add);
  r.objectives?.forEach(add);
  r.events?.forEach((e) => { parts.push(String(Math.abs(e.year))); add(e.text); });
  r.terms?.forEach((x) => { add(x.term); add(x.def); });
  r.slides?.forEach((s) => { add(s.title); s.bullets.forEach(add); });
  r.quiz?.mcq.forEach((q) => add(q.q));
  r.eras?.forEach((e) => add(e.name));
  r.persons?.forEach((p) => { add(p.answer); p.facts.forEach(add); });
  r.statements?.forEach((x) => add(x.text));
  r.words?.forEach((x) => { add(x.answer); add(x.clue); });
  r.quotes?.forEach((x) => { add(x.text); add(x.answer); });
  return normalize(parts.join(' '));
}
