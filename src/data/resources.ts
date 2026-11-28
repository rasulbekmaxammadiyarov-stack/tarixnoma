import { TOPICS } from './topics';
import { GRADES, hasTracks, l, type Grade, type MCQ, type Resource, type Topic, type Track } from './types';

const tagFor: Record<Track, ReturnType<typeof l>> = {
  general: l('Umumiy tarix', 'Ulıwma tariyx'),
  uzbekistan: l('O‘zbekiston tarixi', 'Ózbekstan tariyxı'),
  world: l('Jahon tarixi', 'Dúnya tariyxı'),
};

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

export function yearLabel(year: number, lang: 'uz' | 'kaa') {
  if (year < 0) return lang === 'uz' ? `mil. avv. ${-year}` : `b.e.sh. ${-year}`;
  return String(year);
}

function buildTopicResources(t: Topic): Resource[] {
  const pool = TOPICS.filter((x) => x.grade === t.grade);
  const base = { grade: t.grade, track: t.track, topicId: t.id };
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
    },
    {
      ...base, id: `slides-${t.id}`, type: 'slides', title: t.title, description: t.summary, tags, slides: slidesFor(t),
    },
    {
      ...base, id: `video-${t.id}`, type: 'video', title: t.title, durationMin: t.videoMin, tags,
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
    const suffix = track === 'general' ? l('', '') : l(` — ${tagFor[track].uz}`, ` — ${tagFor[track].kaa}`);
    out.push(
      {
        id: `game-timeline-${grade}-${track}`, type: 'game', game: 'timeline', grade, track,
        title: l(`Vaqt chizig‘i quruvchisi${suffix.uz}`, `Waqıt sızıǵın dúziwshi${suffix.kaa}`),
        description: l('Voqealarni sudrab, to‘g‘ri xronologik tartibda joylashtiring.', 'Waqıyalardı súyrep, durıs xronologiyalıq tártipte jaylastırıń.'),
        tags: [tagFor[track], l('Drag & drop', 'Drag & drop')],
      },
      {
        id: `game-matching-${grade}-${track}`, type: 'game', game: 'matching', grade, track,
        title: l(`Shaxs va atama juftliklari${suffix.uz}`, `Tulǵa hám termin jupları${suffix.kaa}`),
        description: l('Kartochkalarni ochib, atamani ta’rifi bilan juftlang.', 'Kartochkalardı ashıp, termindi anıqlaması menen juplań.'),
        tags: [tagFor[track], l('Xotira o‘yini', 'Yad oyını')],
      },
    );
  }
  out.push({
    id: `game-era-${grade}`, type: 'game', game: 'era', grade, track: 'general',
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
      id: `quiz-final-${grade}-${track}`, type: 'quiz' as const, grade, track,
      title: l(`${grade}-sinf: yakuniy nazorat testi${track === 'general' ? '' : ` (${tagFor[track].uz})`}`,
        `${grade}-klass: juwmaqlawshı qadaǵalaw testi${track === 'general' ? '' : ` (${tagFor[track].kaa})`}`),
      description: l('Sinfdagi barcha mavzular bo‘yicha umumlashtiruvchi test', 'Klasstaǵı barlıq temalar boyınsha ulıwmalastırıwshı test'),
      tags: [tagFor[track], l('Yakuniy', 'Juwmaqlawshı')],
      quiz: { mcq: ts.flatMap((t) => t.questions), chrono: pick },
    };
  });
}

export const BUILTIN_RESOURCES: Resource[] = [
  ...TOPICS.flatMap(buildTopicResources),
  ...GRADES.flatMap(finalQuizzes),
  ...GRADES.flatMap(gameResources),
];

/** Track filter: "general" resources (e.g. map quiz) show under every track. */
export function matchesTrack(r: Resource, filter: Track | 'all') {
  return filter === 'all' || r.track === filter || r.track === 'general';
}

const FOLD: Record<string, string> = { á: 'a', ó: 'o', ú: 'u', ı: 'i', ǵ: 'g', ń: 'n', ʻ: '', '‘': '', '’': '', "'": '', 'ʼ': '', '`': '' };
export function normalize(s: string) {
  return s.toLowerCase().replace(/[áóúıǵńʻ‘’'ʼ`]/g, (c) => FOLD[c] ?? c).normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Search haystack covers both languages so either spelling finds the material. */
export function haystack(r: Resource, topic?: Topic) {
  const parts = [r.title.uz, r.title.kaa, r.description.uz, r.description.kaa, ...r.tags.flatMap((x) => [x.uz, x.kaa])];
  if (topic) {
    parts.push(...topic.points.flatMap((x) => [x.uz, x.kaa]), ...topic.events.flatMap((e) => [String(Math.abs(e.year)), e.text.uz, e.text.kaa]),
      ...topic.terms.flatMap((x) => [x.term.uz, x.term.kaa]));
  }
  return normalize(parts.join(' '));
}
