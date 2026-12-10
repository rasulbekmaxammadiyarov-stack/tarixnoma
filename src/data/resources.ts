import { uzLatinDeep } from '@/lib/uzLatin';
import { TOPICS } from './topics';
import { ruOf } from '@/i18n/ruContent';
import {
  GRADES, hasTracks, l, type Grade, type Lang, type HistEvent, type L, type MCQ, type Resource, type Topic, type Track,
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

function buildTopicResources(t: Topic): Resource[] {
  const pool = TOPICS.filter((x) => x.grade === t.grade);
  const base = { grade: t.grade, track: t.track, topicId: t.id, builtin: true, era: eraOf(t.events[0]) };
  const tags = [tagFor[t.track], ...t.terms.slice(0, 2).map((x) => x.term)];
  return [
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



/** Fresh copy of the shipped template materials (deep-cloned so edits never touch the originals). */
export function builtinResources(): Resource[] {
  const list: Resource[] = [
    ...TOPICS.flatMap(buildTopicResources),
    ...GRADES.flatMap(finalQuizzes),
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
  r.events?.forEach((e) => { parts.push(String(Math.abs(e.year))); add(e.text); });
  r.terms?.forEach((x) => { add(x.term); add(x.def); });
  r.quiz?.mcq.forEach((q) => add(q.q));
  r.statements?.forEach((x) => add(x.text));
  r.rounds?.forEach((x) => { add(x.q); x.options.forEach(add); x.hints?.forEach(add); });
  return normalize(parts.join(' '));
}
