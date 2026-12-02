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
  it('converts the four letters and keeps ng', () => {
    expect(uzLatin('O‘zbekiston')).toBe('Özbekiston');
    expect(uzLatin('g‘alaba')).toBe('ğalaba');
    expect(uzLatin('shahar')).toBe('şahar');
    expect(uzLatin('tarixchi')).toBe('tarixçi');
    expect(uzLatin('tarixchining')).toBe('tarixçining');
    expect(uzLatin('Sinfni tanlang')).toBe('Sinfni tanlang');
    expect(uzLatin('tarixning, davrining, sening, yangi, so‘nggi, ming, dengiz')).toBe('tarixning, davrining, sening, yangi, sönggi, ming, dengiz');
    expect(uzLatin('O‘ZBEKISTON SHAHRI')).toBe('ÖZBEKISTON ŞAHRI');
    expect(uzLatin("o'zbek g`alaba Oʻzbekiston")).toBe('özbek ğalaba Özbekiston');
  });
  it('turns the ñ of an earlier conversion back into ng', () => {
    expect(uzLatin('Yañi davra, miñ yillik, tanlañ')).toBe('Yangi davra, ming yillik, tanlang');
    expect(uzLatin('Söñgi qur’a, jañga')).toBe('Sönggi qur’a, jangga');
    expect(uzLatin('Mañguberdi, Çiñgizxon')).toBe('Manguberdi, Çingizxon');
    expect(uzLatin('YAÑI')).toBe('YANGI');
  });
  it('leaves separation signs, placeholders, abbreviations and file names alone', () => {
    expect(uzLatin('TELEGRAM_ADMIN_CHAT_ID ni chat orqali /start bilan')).toBe('TELEGRAM_ADMIN_CHAT_ID ni chat orqali /start bilan');
    expect(uzLatin('oldida/oxirida shahar/qishloq')).toBe('oldida/oxirida şahar/qişloq');
    expect(uzLatin('ma’lumot, san’at, Qur’on')).toBe('ma’lumot, san’at, Qur’on');
    expect(uzLatin('{lang} tilida {langs} · JPG, PNG yoki WEBP · test.docx')).toBe('{lang} tilida {langs} · JPG, PNG yoki WEBP · test.docx');
    expect(uzLatin('bo‘ylab «Tog‘» bo‘')).toBe('böylab «Toğ» bö');
  });
  it('is idempotent', () => {
    const s = 'O‘qituvchi shu yerda: «Tarixchi» — yangi g‘oya';
    expect(uzLatin(uzLatin(s))).toBe(uzLatin(s));
  });
});

describe('grade cards keep the author\'s Uzbek text verbatim', () => {
  it('spans', () => {
    expect(GRADE_THEMES[6].span.uz).toBe("ODAM PAYDO BO'LGAN DAVRDAN MILODIY 476-YILGACHA");
    expect(GRADE_THEMES[11].span.uz).toBe('XX ASR OXIRI - XXI ASR');
    expect((uz as Dict & { gradeEra: Dict }).gradeEra[7]).toBe("Ilk o'rta asrlar");
  });
});

describe('built-in Uzbek text is in the updated alphabet', () => {
  it('uz.json (except the other languages’ endonyms)', () => {
    // grade era names are kept verbatim as the author wrote them ("Ilk o'rta asrlar")
    const skip = new Set(['lang.kaa', 'lang.ru', 'files.lang_kaa', 'files.lang_ru', 'topics.placeholder_kaa', 'topics.placeholder_ru', 'gradeEra.7', 'gradeEra.8', 'home.heroKicker']);
    // identifiers (TELEGRAM_ADMIN_CHAT_ID) and the loanword "chat" stay as written
    const plain = (v: string) => v.replace(/\b[A-Za-z0-9]+(?:_[A-Za-z0-9]+)+\b/g, '').replace(/\bchat\b/gi, '');
    const bad = flat(uz as Dict).filter(([k, v]) => !skip.has(k) && (OLD.test(plain(v)) || hasOldUz(v) || /[ñÑ]/.test(v)));
    expect(bad).toEqual([]);
    expect((uz as Dict & { lang: Dict }).lang.uz).toBe('Özbekça');
    expect((kaa as Dict & { lang: Dict }).lang.uz).toBe('Özbekça');
  });
  it('materials, games, grade themes, cities and topic lists', () => {
    // grade theme spans are shown verbatim as the author wrote them ("ODAM PAYDO BO'LGAN DAVRDAN ...")
    const all = uzTexts([builtinResources(), GAME_META, CATEGORY_LABEL, CITIES, builtinTopics()]);
    expect(all.length).toBeGreaterThan(10000);
    const bad = all.filter((s) => hasOldUz(s) || /[OoGg][‘’'ʻʼ`]|[ñÑ]/.test(s)).slice(0, 5);
    expect(bad).toEqual([]);
    // ng stays: the shipped texts still use it
    expect(all.filter((s) => /ng/.test(s)).length).toBeGreaterThan(1000);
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
    expect(normalize('tarixçining')).toBe(normalize('tarixchining'));
  });
});

describe('saved copies', () => {
  it('untouched shipped topics are upgraded, edited ones stay', () => {
    const old = uzLatinDeep(builtinTopics()).slice(0, 2).map((t) => ({ ...t }));
    // simulate copies saved before the update (old spelling) and one an admin rewrote
    const saved = [
      { ...old[0], title: { ...old[0].title, uz: 'Tarix fani va tarixiy manbalar' }, description: { ...old[0].description, uz: 'Tarix nimani o‘rganadi, manbalar qanday turlarga bo‘linadi va vaqt qanday hisoblanadi.' } },
      { ...old[1], title: { ...old[1].title, uz: 'Mening o‘z sarlavham' } },
      // saved by the earlier version (ng written as ñ)
      { ...old[0], id: old[0].id, title: { ...old[0].title, uz: 'Tarix fani va tarixiy manbalar' }, description: { ...old[0].description, uz: 'Tarix nimani örganadi, manbalar qanday turlarga bölinadi va vaqt qanday hisoblanadi.' } },
    ];
    const { list, changed } = upgradeTopicsUz(saved);
    expect(list[0].description.uz).toBe('Tarix nimani örganadi, manbalar qanday turlarga bölinadi va vaqt qanday hisoblanadi.');
    expect(list[1].title.uz).toBe('Mening o‘z sarlavham');
    expect(changed.map((t) => t.id)).toEqual([saved[0].id]);
    // an ñ-spelled copy of a shipped topic gets the shipped text back with ng
    const nTopic = builtinTopics().find((t) => /ng/.test(t.title.uz))!;
    const prev = { ...nTopic, title: { ...nTopic.title, uz: nTopic.title.uz.replace(/ng/g, 'ñ') } };
    expect(upgradeTopicsUz([prev]).list[0].title.uz).toBe(nTopic.title.uz);
    // a teacher's own topic with ñ in it is not touched
    const own = { ...prev, builtin: false };
    expect(upgradeTopicsUz([own]).list[0].title.uz).toBe(prev.title.uz);
  });
});
