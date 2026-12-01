import { describe, expect, it } from 'vitest';
import { hasOldUz, uzLatin, uzLatinDeep } from '@/lib/uzLatin';
import uz from '@/i18n/uz.json';
import kaa from '@/i18n/kaa.json';
import { builtinResources, normalize } from '@/data/resources';
import { GAME_META, CATEGORY_LABEL } from '@/data/gameMeta';
import { GRADE_THEMES } from '@/data/gradeThemes';
import { CITIES } from '@/data/games';
import { builtinTopics, upgradeTopicsUz } from '@/data/topicList';
import { ruOf } from '@/i18n/ruContent';

type Dict = { [k: string]: string | Dict };
const flat = (d: Dict, p = ''): [string, string][] => Object.entries(d).flatMap(([k, v]) => (typeof v === 'string' ? [[p + k, v] as [string, string]] : flat(v, `${p}${k}.`)));
const uzTexts = (v: unknown, out: string[] = []): string[] => {
  if (Array.isArray(v)) v.forEach((x) => uzTexts(x, out));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (k === 'uz' && typeof x === 'string') out.push(x); else uzTexts(x, out); }
  return out;
};
/** letters of the old spelling that must not survive in built-in Uzbek text */
const OLD = /[OoGg][‘’'ʻʼ`]|sh|ch/i;

describe('uzLatin', () => {
  it('converts the four letters and ng', () => {
    expect(uzLatin('O‘zbekiston')).toBe('Özbekiston');
    expect(uzLatin('g‘alaba')).toBe('ğalaba');
    expect(uzLatin('shahar')).toBe('şahar');
    expect(uzLatin('tarixchi')).toBe('tarixçi');
    expect(uzLatin('Sinfni tanlang')).toBe('Sinfni tanlañ');
    expect(uzLatin('Yangi davra, ming yillik, dengiz')).toBe('Yañi davra, miñ yillik, deñiz');
    expect(uzLatin('O‘ZBEKISTON SHAHRI')).toBe('ÖZBEKISTON ŞAHRI');
    expect(uzLatin("o'zbek g`alaba Oʻzbekiston")).toBe('özbek ğalaba Özbekiston');
  });
  it('keeps n + g where they are two sounds', () => {
    expect(uzLatin('Saqlanganlar')).toBe('Saqlanganlar');
    expect(uzLatin('Hindistonga, menga')).toBe('Hindistonga, menga');
    expect(uzLatin('keyingi, bugungi')).toBe('keyingi, bugungi');
    expect(uzLatin('Angliya, ingliz, Vengriya')).toBe('Angliya, ingliz, Vengriya');
    expect(uzLatin('kengash, tenglik')).toBe('keñaş, teñlik');
    expect(uzLatin('Manguberdi')).toBe('Mañguberdi');
  });
  it('leaves separation signs, placeholders, abbreviations and file names alone', () => {
    expect(uzLatin('ma’lumot, san’at, Qur’on')).toBe('ma’lumot, san’at, Qur’on');
    expect(uzLatin('{lang} tilida {langs} · JPG, PNG yoki WEBP · test.docx')).toBe('{lang} tilida {langs} · JPG, PNG yoki WEBP · test.docx');
    expect(uzLatin('bo‘ylab «Tog‘» bo‘')).toBe('böylab «Toğ» bö');
  });
  it('is idempotent', () => {
    const s = 'O‘qituvchi shu yerda: «Tarixchi» — yangi g‘oya';
    expect(uzLatin(uzLatin(s))).toBe(uzLatin(s));
  });
});

describe('built-in Uzbek text is in the updated alphabet', () => {
  it('uz.json (except the other languages’ endonyms)', () => {
    const skip = new Set(['lang.kaa', 'lang.ru', 'files.lang_kaa', 'files.lang_ru', 'topics.placeholder_kaa', 'topics.placeholder_ru']);
    const bad = flat(uz as Dict).filter(([k, v]) => !skip.has(k) && (OLD.test(v) || hasOldUz(v)));
    expect(bad).toEqual([]);
    expect((uz as Dict & { lang: Dict }).lang.uz).toBe('Özbekça');
    expect((kaa as Dict & { lang: Dict }).lang.uz).toBe('Özbekça');
  });
  it('materials, games, grade themes, cities and topic lists', () => {
    const all = uzTexts([builtinResources(), GAME_META, CATEGORY_LABEL, GRADE_THEMES, CITIES, builtinTopics()]);
    expect(all.length).toBeGreaterThan(10000);
    const bad = all.filter((s) => hasOldUz(s) || /[OoGg][‘’'ʻʼ`]/.test(s)).slice(0, 5);
    expect(bad).toEqual([]);
  });
  it('Karakalpak and Russian stay as they were; Russian lookup still works', () => {
    const r = builtinResources().find((x) => x.topicId === 'g5-sources' && x.type === 'lesson')!;
    expect(r.title.kaa).toContain('Tariyx');
    expect(r.title.uz).toBe('Tarix fani va tarixiy manbalar');
    const topic = builtinTopics().find((t) => t.id === 'g5-sources')!;
    expect(topic.description.uz).toContain('örganadi');
    // the Russian dictionary is keyed by the old Uzbek text; converted text must still find it
    expect(ruOf({ uz: uzLatin('Tarix nimani o‘rganadi, manbalar qanday turlarga bo‘linadi va vaqt qanday hisoblanadi.'), kaa: '' })).toMatch(/^Что изучает история/);
  });
  it('search matches old and new spelling', () => {
    expect(normalize('Özbekiston şahri')).toBe(normalize('O‘zbekiston shahri'));
    expect(normalize('tanlañ')).toBe(normalize('tanlang'));
  });
});

describe('saved copies', () => {
  it('untouched shipped topics are upgraded, edited ones stay', () => {
    const old = uzLatinDeep(builtinTopics()).slice(0, 2).map((t) => ({ ...t }));
    // simulate copies saved before the update (old spelling) and one an admin rewrote
    const saved = [
      { ...old[0], title: { ...old[0].title, uz: 'Tarix fani va tarixiy manbalar' }, description: { ...old[0].description, uz: 'Tarix nimani o‘rganadi, manbalar qanday turlarga bo‘linadi va vaqt qanday hisoblanadi.' } },
      { ...old[1], title: { ...old[1].title, uz: 'Mening o‘z sarlavham' } },
    ];
    const { list, changed } = upgradeTopicsUz(saved);
    expect(list[0].description.uz).toBe('Tarix nimani örganadi, manbalar qanday turlarga bölinadi va vaqt qanday hisoblanadi.');
    expect(list[1].title.uz).toBe('Mening o‘z sarlavham');
    expect(changed.map((t) => t.id)).toEqual([saved[0].id]);
  });
});
