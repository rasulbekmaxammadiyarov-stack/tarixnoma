import { describe, expect, it } from 'vitest';
import { mergeTranslation, parseJson, parseTable } from '../src/lib/quizImport';
import { parseQuizText } from '../src/lib/wordImport';
import { quizLang, shownText } from '../src/lib/quizLang';

const lines = (s: string) => s.split('\n').map((text) => ({ text }));

describe('test import fills only the chosen language', () => {
  it('Word text → only that language, others empty', () => {
    for (const lang of ['uz', 'kaa', 'ru'] as const) {
      const q = parseQuizText(lines('1. Savol?\nA) bir\nB) ikki\nJavob: B\nIzoh: tuşuntiriş'), lang).questions[0];
      const others = (['uz', 'kaa', 'ru'] as const).filter((l) => l !== lang);
      expect(q.q[lang]).toBe('Savol?');
      expect(q.options[1][lang]).toBe('ikki');
      expect(q.explain?.[lang]).toBe('tuşuntiriş');
      for (const o of others) { expect(q.q[o]).toBe(''); expect(q.options[0][o]).toBe(''); expect(q.explain?.[o]).toBe(''); }
    }
  });
  it('CSV: untagged columns go to the chosen language, tagged columns keep their own', () => {
    const r = parseTable([['question_uz', 'question_ru', 'A', 'B', 'answer'], ['Qaçon?', 'Когда?', '1336', '1370', 'A']], 'kaa');
    const q = r.questions[0];
    expect(q.q).toEqual({ uz: 'Qaçon?', kaa: '', ru: 'Когда?' });
    expect(q.options[0]).toEqual({ uz: '', kaa: '1336', ru: '' });
  });
  it('JSON plain strings → chosen language only', () => {
    const q = parseJson(JSON.stringify([{ question: 'Вопрос?', options: ['а', 'б'], answer: 'A' }]), 'ru').questions[0];
    expect(q.q).toEqual({ uz: '', kaa: '', ru: 'Вопрос?' });
  });
  it('translation is merged in order without touching other languages or the answer', () => {
    const uz = parseQuizText(lines('1. Savol?\nA) bir\nB) ikki\nJavob: B'), 'uz').questions;
    const ru = parseQuizText(lines('1. Вопрос?\nA) один\nB) два\nОтвет: A\n2. Ещё?\nA) x\nB) y\nОтвет: A'), 'ru').questions;
    const m = mergeTranslation(uz, ru, 'ru');
    expect(m).toHaveLength(2);
    expect(m[0].q).toEqual({ uz: 'Savol?', kaa: '', ru: 'Вопрос?' });
    expect(m[0].options[1]).toEqual({ uz: 'ikki', kaa: '', ru: 'два' });
    expect(m[0].answer).toBe(1);
  });
  it('a test is shown in one language and never in a missing translation', () => {
    const mcq = parseQuizText(lines('1. Savol?\nA) bir\nB) ikki\nJavob: B'), 'uz').questions;
    expect(quizLang(mcq, 'uz')).toBe('uz');
    expect(quizLang(mcq, 'kaa', 'uz')).toBe('uz');
    expect(shownText(mcq[0].q, 'kaa')).toBe('');
    const both = mergeTranslation(mcq, parseQuizText(lines('1. Soraw?\nA) bir\nB) eki\nJuwap: B'), 'kaa').questions, 'kaa');
    expect(quizLang(both, 'kaa')).toBe('kaa');
  });
});
