import { v4Games } from './gameContent';
import { uzLatinDeep } from '@/lib/uzLatin';
import { TOPICS } from './topics';
import { ERAS, MAP_QUESTIONS } from './games';
import { personSets, quoteSets, type SetKey } from './classroomGames';
import { ruOf } from '@/i18n/ruContent';
import {
  GRADES, hasTracks, l, type Grade, type Lang, type HistEvent, type L, type LessonStage, type MCQ, type Resource, type Statement, type Topic, type Track, type WordItem,
} from './types';

const tagFor: Record<Track, L> = {
  general: l('Umumiy tarix', 'Ulıwma tariyx', 'Всеобщая история'),
  uzbekistan: l('O‘zbekiston tarixi', 'Ózbekstan tariyxı', 'История Узбекистана'),
  world: l('Jahon tarixi', 'Dúnya tariyxı', 'Всемирная история'),
};

export function yearLabel(year: number, lang: Lang) {
  if (year < 0) return lang === 'uz' ? `mil. avv. ${-year}` : lang === 'ru' ? `${-year} г. до н. э.` : `b.e.sh. ${-year}`;
  return String(year);
}
export const eraOf = (e?: HistEvent): L | undefined => (e ? l(yearLabel(e.year, 'uz'), yearLabel(e.year, 'kaa'), yearLabel(e.year, 'ru')) : undefined);

/* ── Default lesson-plan texts (also used as a template for new lesson plans) ── */
export const DEFAULT_NOTES = uzLatinDeep(l(
  'Darsni xarita va vaqt chizig‘i bilan boshlang. Asosiy sanalarni doskaga yozib, mavzu oxirida «Vaqt chizig‘i» o‘yini orqali mustahkamlang. Guruh ishida har bir guruhga bitta tayanch tushunchani tushuntirib berish vazifasini bering.',
  'Sabaqtı karta hám waqıt sızıǵı menen baslań. Tiykarǵı sánelerdi taxtaǵa jazıp, tema aqırında «Waqıt sızıǵı» oyını arqalı bekkemleń. Topar jumısında hár bir toparǵa bir tayanısh túsinikti túsindirip beriw tapsırmasın beriń.',
  'Начните урок с карты и ленты времени. Запишите основные даты на доске и закрепите тему игрой «Лента времени». В групповой работе дайте каждой группе задание объяснить одно ключевое понятие.',
));
export const DEFAULT_HOMEWORK = uzLatinDeep(l(
  'Mavzuni o‘qish, 3 ta muhim sanani vaqt chizig‘iga joylashtirish va qisqa esse (5–7 gap) yozish.',
  'Temanı oqıw, 3 áhmiyetli sáneni waqıt sızıǵına jaylastırıw hám qısqa esse (5–7 gáp) jazıw.',
  'Прочитать тему, расположить 3 важные даты на ленте времени и написать короткое эссе (5–7 предложений).',
));
export const DEFAULT_EQUIPMENT = uzLatinDeep(l(
  'Tarixiy xarita, proyektor, taqdimot, tarqatma kartochkalar',
  'Tariyxıy karta, proektor, prezentaciya, tarqatpa kartochkalar',
  'Историческая карта, проектор, презентация, раздаточные карточки',
));
const join = (items: L[], sep: string): L => l(items.map((x) => x.uz).join(sep), items.map((x) => x.kaa).join(sep), items.map(ruOf).join(sep));

export function defaultStages(t?: Topic): LessonStage[] {
  return uzLatinDeep(stagesOf(t));
}
function stagesOf(t?: Topic): LessonStage[] {
  const blank = l('', '');
  return [
    { title: l('Tashkiliy qism', 'Shólkemlestiriw bólimi', 'Организационный момент'), min: 2, text: l('Salomlashish, davomatni aniqlash, darsga tayyorgarlik', 'Sálemlesiw, qatnasıwdı anıqlaw, sabaqqa tayarlıq', 'Приветствие, проверка посещаемости, подготовка к уроку') },
    { title: l('Uy vazifasini tekshirish', 'Úy tapsırmasın tekseriw', 'Проверка домашнего задания'), min: 5, text: l('Savol-javob, o‘tgan mavzu bo‘yicha qisqa so‘rov', 'Soraw-juwap, ótken tema boyınsha qısqa soraw', 'Вопросы и ответы, краткий опрос по прошлой теме') },
    { title: l('Yangi mavzu bayoni', 'Jańa temanı túsindiriw', 'Изложение новой темы'), min: 18, text: t ? join(t.points, ' · ') : blank },
    { title: l('Mustahkamlash (guruhlarda ishlash)', 'Bekkemlew (toparlarda islew)', 'Закрепление (работа в группах)'), min: 12, text: t ? join(t.terms.map((x) => x.term), ', ') : blank },
    { title: l('Baholash va yakun', 'Bahalaw hám juwmaq', 'Оценивание и итоги'), min: 5, text: t ? join(t.questions.map((x) => x.q), ' ') : blank },
    { title: l('Uyga vazifa', 'Úyge tapsırma', 'Домашнее задание'), min: 3, text: DEFAULT_HOMEWORK },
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
      q: l(`«${term.term.uz}» tushunchasining to‘g‘ri ta’rifini toping`, `«${term.term.kaa}» túsiniginiń durıs anıqlamasın tabıń`, `Найдите верное определение понятия «${ruOf(term.term)}»`),
      options,
      answer,
    };
  });
}

function slidesFor(t: Topic): Resource['slides'] {
  return [
    { title: t.title, bullets: [t.summary] },
    { title: l('Dars rejasi', 'Sabaq rejesi', 'План урока'), bullets: t.points },
    { title: l('Muhim sanalar', 'Áhmiyetli sáneler', 'Важные даты'), bullets: t.events.map((e) => l(`${yearLabel(e.year, 'uz')} — ${e.text.uz}`, `${yearLabel(e.year, 'kaa')} — ${e.text.kaa}`, `${yearLabel(e.year, 'ru')} — ${ruOf(e.text)}`)) },
    { title: l('Tayanch tushunchalar', 'Tayanısh túsinikler', 'Ключевые понятия'), bullets: t.terms.map((x) => l(`${x.term.uz} — ${x.def.uz}`, `${x.term.kaa} — ${x.def.kaa}`, `${ruOf(x.term)} — ${ruOf(x.def)}`)) },
    ...t.points.slice(0, 2).map((pt, i) => ({
      title: l(`Asosiy g‘oya ${i + 1}`, `Tiykarǵı ideya ${i + 1}`, `Главная мысль ${i + 1}`),
      bullets: [pt, l('Manba bilan ishlash: matndan dalil toping', 'Derek penen islew: tekstten dálil tabıń', 'Работа с источником: найдите доказательство в тексте')],
    })),
    { title: l('Muhokama uchun savollar', 'Talqılaw ushın sorawlar', 'Вопросы для обсуждения'), bullets: t.questions.map((x) => x.q) },
    { title: l('Xulosa', 'Juwmaq', 'Итоги'), bullets: [t.summary, l('Uyga vazifa: mavzu bo‘yicha vaqt chizig‘i tuzing', 'Úyge tapsırma: tema boyınsha waqıt sızıǵın dúziń', 'Домашнее задание: составьте ленту времени по теме')] },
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
        l(`O‘quvchilar «${t.title.uz}» mavzusidagi asosiy voqea va sanalarni biladi`, `Oqıwshılar «${t.title.kaa}» temasındaǵı tiykarǵı waqıyalar hám sánelerdi biledi`, `Ученики знают основные события и даты темы «${ruOf(t.title)}»`),
        l('Tarixiy manbalar asosida sabab-oqibat bog‘liqliklarini tahlil qiladi', 'Tariyxıy deregler tiykarında sebep-aqıbet baylanısların analizleydi', 'Анализируют причинно-следственные связи на основе исторических источников'),
        l('Tayanch tushunchalarni o‘z so‘zlari bilan izohlaydi', 'Tayanısh túsiniklerdi óz sózleri menen túsindiredi', 'Объясняют ключевые понятия своими словами'),
        l('Milliy va umuminsoniy merosga hurmat tuyg‘usi shakllanadi', 'Milliy hám ulıwma insaniy mieraske húrmet sezimi qáliplesedi', 'Формируется уважение к национальному и общечеловеческому наследию'),
      ],
      stages: defaultStages(t), notes: DEFAULT_NOTES, homework: DEFAULT_HOMEWORK, equipment: DEFAULT_EQUIPMENT,
      events: t.events, terms: t.terms,
    },
    { ...base, id: `slides-${t.id}`, type: 'slides', title: t.title, description: t.summary, tags, slides: slidesFor(t) },
    {
      ...base, id: `video-${t.id}`, type: 'video', title: t.title, durationMin: t.videoMin, tags, events: t.events,
      description: l(`Videodars: ${t.summary.uz}`, `Videosabaq: ${t.summary.kaa}`, `Видеоурок: ${ruOf(t.summary)}`),
    },
    {
      ...base, id: `quiz-${t.id}`, type: 'quiz', title: t.title, tags,
      description: l('Bir javobli savollar va voqealarni xronologik tartiblash', 'Bir juwaplı sorawlar hám waqıyalardı xronologiyalıq tártiplew', 'Вопросы с одним ответом и хронологический порядок событий'),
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
    const suffix = track === 'general' ? l('', '') : l(` — ${tagFor[track].uz}`, ` — ${tagFor[track].kaa}`, ` — ${tagFor[track].ru}`);
    const common = { grade, track, builtin: true, type: 'game' as const };
    out.push(
      {
        ...common, id: `game-timeline-${grade}-${track}`, game: 'timeline', events, era: eraOf([...events].sort((a, b) => a.year - b.year)[0]),
        title: l(`Vaqt chizig‘i quruvchisi${suffix.uz}`, `Waqıt sızıǵın dúziwshi${suffix.kaa}`, `Конструктор ленты времени${suffix.ru ?? ''}`),
        description: l('Voqealarni sudrab, to‘g‘ri xronologik tartibda joylashtiring.', 'Waqıyalardı súyrep, durıs xronologiyalıq tártipte jaylastırıń.', 'Перетащите события и расположите их в правильном хронологическом порядке.'),
        tags: [tagFor[track], l('Sudrab joylash', 'Súyrep jaylastırıw', 'Перетаскивание')],
      },
      {
        ...common, id: `game-matching-${grade}-${track}`, game: 'matching', terms: topics.flatMap((x) => x.terms),
        title: l(`Shaxs va atama juftliklari${suffix.uz}`, `Tulǵa hám termin jupları${suffix.kaa}`, `Пары: личности и понятия${suffix.ru ?? ''}`),
        description: l('Kartochkalarni ochib, atamani ta’rifi bilan juftlang.', 'Kartochkalardı ashıp, termindi anıqlaması menen juplań.', 'Открывайте карточки и соединяйте понятие с его определением.'),
        tags: [tagFor[track], l('Xotira o‘yini', 'Yad oyını', 'Игра на память')],
      },
    );
  }
  out.push({
    id: `game-era-${grade}`, type: 'game', game: 'era', grade, track: 'general', builtin: true,
    eras: ERAS.filter((e) => e.minGrade <= grade).map(({ id, name, period, clues }) => ({ id, name, period, clues })),
    mapQuestions: MAP_QUESTIONS,
    title: l('Xarita va davr viktorinasi', 'Karta hám dáwir viktorinası', 'Викторина «Карта и эпоха»'),
    description: l('Belgilar bo‘yicha saltanatni aniqlang va xaritada shaharni toping.', 'Belgiler boyınsha saltanattı anıqlań hám kartada qalanı tabıń.', 'Определите державу по признакам и найдите город на карте.'),
    tags: [l('Xarita', 'Karta', 'Карта'), l('Viktorina', 'Viktorina', 'Викторина')],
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
        `${grade}-klass: juwmaqlawshı qadaǵalaw testi${track === 'general' ? '' : ` (${tagFor[track].kaa})`}`,
        `${grade} класс: итоговый контрольный тест${track === 'general' ? '' : ` (${tagFor[track].ru})`}`),
      description: l('Sinfdagi barcha mavzular bo‘yicha umumlashtiruvchi test', 'Klasstaǵı barlıq temalar boyınsha ulıwmalastırıwshı test', 'Обобщающий тест по всем темам класса'),
      tags: [tagFor[track], l('Yakuniy', 'Juwmaqlawshı', 'Итоговый')],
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
      text: l(`${yearLabel(y, 'uz')} — ${e.text.uz}`, `${yearLabel(y, 'kaa')} — ${e.text.kaa}`, `${yearLabel(y, 'ru')} — ${ruOf(e.text)}`),
      isTrue,
      explain: isTrue
        ? l(`To‘g‘ri: bu voqea ${yearLabel(e.year, 'uz')}-yilda sodir bo‘lgan.`, `Durıs: bul waqıya ${yearLabel(e.year, 'kaa')}-jılı júz bergen.`, `Верно: это событие произошло в ${yearLabel(e.year, 'ru')}${e.year > 0 ? ' году' : ''}.`)
        : l(`Afsona: aslida bu voqea ${yearLabel(e.year, 'uz')}-yilda sodir bo‘lgan.`, `Ápsana: shın mánisinde bul waqıya ${yearLabel(e.year, 'kaa')}-jılı júz bergen.`, `Миф: на самом деле это событие произошло в ${yearLabel(e.year, 'ru')}${e.year > 0 ? ' году' : ''}.`),
    };
  });
}
/** Chest words: glossary terms (short enough to guess letter by letter). */
const wordsFrom = (topics: Topic[]): WordItem[] =>
  topics.flatMap((t) => t.terms).filter((x) => x.term.uz.replace(/[^\p{L}]/gu, '').length <= 16).slice(0, 8).map((x) => ({ answer: x.term, clue: x.def }));

const setLabel = (set: SetKey): L =>
  set === 'a' ? l(' — 1-to‘plam', ' — 1-toplam', ' — набор 1') : set === 'b' ? l(' — 2-to‘plam', ' — 2-toplam', ' — набор 2') : l(` — ${tagFor[set].uz}`, ` — ${tagFor[set].kaa}`, ` — ${tagFor[set].ru}`);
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
        title: l(`«Kim menman?» — tarixiy shaxs detektivi${sfx.uz}`, `«Men kim?» — tariyxıy tulǵa detektivi${sfx.kaa}`, `«Кто я?» — детектив исторических личностей${sfx.ru ?? ''}`),
        description: l('Faktlar birin-ketin ochiladi: qanchalik tez topsangiz, shunchalik ko‘p ball (100 → 25).', 'Faktler birim-birim ashıladı: qanshelli tez tapsańız, sonshelli kóp ball (100 → 25).', 'Факты открываются по одному: чем быстрее угадаете, тем больше баллов (100 → 25).'),
        tags: [tagFor[common.track], l('Detektiv', 'Detektiv', 'Детектив')],
      },
      {
        ...common, id: `game-truefalse-${grade}-${set}`, game: 'truefalse', statements: statementsFrom(topics.flatMap((t) => t.events)),
        title: l(`«Haqiqatmi yoki Afsona?» — tezkor duel${sfx.uz}`, `«Haqıyqatpa yamasa Ápsana?» — tez duel${sfx.kaa}`, `«Правда или миф?» — быстрая дуэль${sfx.ru ?? ''}`),
        description: l('Ikki jamoa 15 soniyada «Haqiqat» yoki «Afsona»ni tanlaydi; har savoldan so‘ng izoh.', 'Eki topar 15 sekundta «Haqıyqat» yamasa «Ápsana»nı tańlaydı; hár sorawdan keyin túsinik.', 'Две команды за 15 секунд выбирают «Правда» или «Миф»; после каждого вопроса — пояснение.'),
        tags: [tagFor[common.track], l('Duel', 'Duel', 'Дуэль')],
      },
      {
        ...common, id: `game-chest-${grade}-${set}`, game: 'chest', words: wordsFrom(topics),
        title: l(`«Tarixiy Sandiq» — atamani top${sfx.uz}`, `«Tariyxıy Sandıq» — termindi tap${sfx.kaa}`, `«Исторический сундук» — найди термин${sfx.ru ?? ''}`),
        description: l('Ta’rifga qarab atamani harfma-harf toping va sandiq qulfini oching. 6 ta urinish.', 'Anıqlamaǵa qarap termindi hárip-hárip tabıń hám sandıq qulpın ashıń. 6 urınıs.', 'По определению отгадайте термин по буквам и откройте замок сундука. 6 попыток.'),
        tags: [tagFor[common.track], l('So‘z o‘yini', 'Sóz oyını', 'Игра в слова')],
      },
      {
        ...common, id: `game-source-${grade}-${set}`, game: 'source', quotes: quotes.find((q) => q.set === set)?.items ?? [],
        title: l(`«Manba egasini top!»${sfx.uz}`, `«Derektiń iyesin tap!»${sfx.kaa}`, `«Найди автора источника!»${sfx.ru ?? ''}`),
        description: l('Iqtibos, farmon yoki asardan parcha: muallifi yoki davrini toping.', 'Citata, pármen yamasa shıǵarmadan úzindi: avtorın yamasa dáwirin tabıń.', 'Цитата, указ или отрывок из сочинения: определите автора или эпоху.'),
        tags: [tagFor[common.track], l('Manbashunoslik', 'Derektanıw', 'Источниковедение')],
      },
    ];
    return out;
  });
}

export { isV4Game } from './gameContent';
/** Ids of the projector games added in database version 3 (used to migrate older saved databases). */
export const isV3Game = (id: string) => /^game-(whoami|truefalse|chest|source)-/.test(id);

/** Fresh copy of the shipped template materials (deep-cloned so edits never touch the originals). */
export function builtinResources(): Resource[] {
  const list: Resource[] = [
    ...TOPICS.flatMap(buildTopicResources),
    ...GRADES.flatMap(finalQuizzes),
    ...GRADES.flatMap(gameResources),
    ...GRADES.flatMap(classroomGames),
    ...v4Games(),
  ];
  // deep copy (edits never touch the originals) with the Uzbek texts in the updated alphabet
  return uzLatinDeep(list);
}

/** Track filter: "general" resources (e.g. map quiz) show under every track. */
export function matchesTrack(r: Resource, filter: Track | 'all') {
  return filter === 'all' || r.track === filter || r.track === 'general';
}

/* search matches old and updated Uzbek spelling alike: ş/sh, ç/ch, ö/o‘, ğ/g‘ (and ñ from an earlier conversion = ng) */
const FOLD: Record<string, string> = { ş: 'sh', ç: 'ch', ñ: 'ng', ё: 'е', á: 'a', ó: 'o', ú: 'u', ı: 'i', ǵ: 'g', ń: 'n', ʻ: '', '‘': '', '’': '', "'": '', 'ʼ': '', '`': '' };
export function normalize(s: string) {
  return s.toLowerCase().replace(/[şçñёáóúıǵńʻ‘’'ʼ`]/g, (c) => FOLD[c] ?? c).normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Search haystack built from the material's own content, in both languages. */
export function haystack(r: Resource) {
  const parts: string[] = [];
  const add = (x?: L) => { if (x) parts.push(x.uz, x.kaa, ruOf(x)); };
  add(r.title); add(r.description); add(r.era); r.tags.forEach(add);
  if (r.file) parts.push(r.file.name, r.file.ext);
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
