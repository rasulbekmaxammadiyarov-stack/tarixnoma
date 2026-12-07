import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { makeDocxTemplate, parseQuizText, parseWordFile } from '@/lib/wordImport';
import { parseQuizFile } from '@/lib/quizImport';

const fx = (name: string) => { const b = readFileSync(resolve(process.cwd(), 'tests/fixtures', name)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const word = (name: string, lang: 'uz' | 'kaa' | 'ru' = 'uz') => parseWordFile(name.endsWith('.docx') ? 'docx' : 'doc', fx(name), lang);
const lines = (s: string) => s.split('\n').map((text) => ({ text }));

describe('parseQuizText — ways teachers write tests', () => {
  it('numbered questions, A) options, "Javob:" and "Izoh:"', () => {
    const r = parseQuizText(lines('1. Amir Temur qachon tug‘ilgan?\nA) 1320\nB) 1336\nC) 1370\nD) 1405\nJavob: B\nIzoh: Kesh yaqinida.'));
    expect(r.errors).toEqual([]);
    expect(r.questions).toHaveLength(1);
    expect(r.questions[0].answer).toBe(1);
    expect(r.questions[0].options.map((o) => o.uz)).toEqual(['1320', '1336', '1370', '1405']);
    expect(r.questions[0].explain?.uz).toBe('Kesh yaqinida.');
  });
  it('options on one line, "To‘g‘ri javob:", 2) numbering', () => {
    const r = parseQuizText(lines('2) Poytaxt?\nA) Xiva  B) Buxoro  C) Nukus  D) Toshkent\nTo‘g‘ri javob: C'));
    expect(r.questions[0].options).toHaveLength(4);
    expect(r.questions[0].answer).toBe(2);
  });
  it('star / plus / ✓ marks and "(to‘g‘ri)"', () => {
    expect(parseQuizText(lines('1. S?\nA. a\n*B. b\nC. c')).questions[0].answer).toBe(1);
    expect(parseQuizText(lines('1. S?\nA) a\nB) b\n+C) c')).questions[0].answer).toBe(2);
    expect(parseQuizText(lines('1. S?\nA) a ✓\nB) b\nC) c')).questions[0].answer).toBe(0);
    expect(parseQuizText(lines('1. S?\nA) a\nB) b (to‘g‘ri)\nC) c')).questions[0].answer).toBe(1);
  });
  it('bold / highlighted option is the answer when it is the only one', () => {
    const r = parseQuizText([{ text: '1. S?' }, { text: 'a) x' }, { text: 'b) y', marked: true }, { text: 'c) z' }]);
    expect(r.questions[0].answer).toBe(1);
  });
  it('"Savol 3:", "7-savol." and answer key at the end', () => {
    const r = parseQuizText(lines('Savol 3: Birinchi?\nA) a\nB) b\n7-savol. Ikkinchi?\nA) c\nB) d\nC) e\nJavoblar: 3-B, 7-C'));
    expect(r.questions.map((q) => q.answer)).toEqual([1, 2]);
  });
  it('plain option lines after a question ending with "?"', () => {
    const r = parseQuizText(lines('Teshiktosh qayerda?\nXorazm\n*Surxondaryo\nNavoiy'));
    expect(r.questions[0].options.map((o) => o.uz)).toEqual(['Xorazm', 'Surxondaryo', 'Navoiy']);
    expect(r.questions[0].answer).toBe(1);
  });
  it('Russian: Вопрос, А)–Г), Ответ, Пояснение', () => {
    const r = parseQuizText(lines('Вопрос 1. Год?\nА) 1320\nБ) 1336\nВ) 1370\nГ) 1405\nОтвет: Б\nПояснение: близ Кеша'), 'ru');
    expect(r.questions[0].answer).toBe(1);
    expect(r.questions[0].explain?.ru).toBe('близ Кеша');
  });
  it('answer given as the option text or a number', () => {
    expect(parseQuizText(lines('1. S?\nA) Xiva\nB) Nukus\nJavob: Nukus')).questions[0].answer).toBe(1);
    expect(parseQuizText(lines('1. S?\nA) a\nB) b\nC) c\nJavob: 3')).questions[0].answer).toBe(2);
  });
  it('reports missing answers, too few options and short option lists', () => {
    const r = parseQuizText(lines('1. Javobsiz?\nA) a\nB) b\n2. Bitta?\nA) yolg‘iz\nJavob: A\n3. Uchta?\nA) x\nB) y\nC) z\nJavob: A'));
    expect(r.errors).toEqual([{ row: 1, code: 'badAnswer', unit: 'question' }, { row: 2, code: 'fewOptions', unit: 'question' }]);
    expect(r.questions).toHaveLength(1);
    expect(r.warnings).toContainEqual({ row: 3, code: 'lessThan4', unit: 'question' });
  });
  it('a year at the start of a sentence is not a question number', () => {
    const r = parseQuizText(lines('1. Qaysi voqea?\nA) 1991-yil mustaqillik\nB) 1992-yil Konstitutsiya\nJavob: A'));
    expect(r.questions).toHaveLength(1);
    expect(r.questions[0].options[0].uz).toBe('1991-yil mustaqillik');
  });
});

describe('.docx files', () => {
  it('numbered text with many answer styles', () => {
    const r = word('numbered.docx');
    expect(r.fatal).toBeUndefined();
    expect(r.questions.map((q) => q.answer)).toEqual([1, 2, 1, 2, 2]);
    expect(r.questions[2].explain?.uz).toContain('savdo yo‘li edi');
    expect(r.questions[3].options.map((o) => o.uz)).toEqual(['1989', '1990', '1991', '1992']);
    expect(r.errors).toEqual([{ row: 5, code: 'badAnswer', unit: 'question' }, { row: 6, code: 'fewOptions', unit: 'question' }]);
    expect(r.warnings).toContainEqual({ row: 7, code: 'lessThan4', unit: 'question' });
  });
  it('Word automatic numbering and an answer key', () => {
    const r = word('autonumber.docx');
    expect(r.questions).toHaveLength(2);
    expect(r.questions[0].options.map((o) => o.uz)).toEqual(['1453', '1492', '1519', '1600']);
    expect(r.questions.map((q) => q.answer)).toEqual([1, 0]);
  });
  it('a Savol | A | B | C | D | Javob | Izoh table', () => {
    const r = word('table.docx');
    expect(r.questions).toHaveLength(2);
    expect(r.questions[0].answer).toBe(1);
    expect(r.questions[0].explain?.uz).toBe('Ellikqal’a tumanida');
    expect(r.errors).toEqual([{ row: 4, code: 'badAnswer' }]);
  });
  it('Russian document', () => {
    const r = word('russian.docx');
    expect(r.questions.map((q) => q.answer)).toEqual([1, 2]);
  });
  it('plain option lines marked by * and by highlight', () => {
    const r = word('plain.docx');
    expect(r.questions.map((q) => q.answer)).toEqual([1, 1]);
  });
  it('a broken .docx is rejected with a clear code', () => {
    expect(word('broken.docx').fatal).toBe('docx');
  });
});

describe('.doc files (Word 97–2003)', () => {
  it('text questions from a real .doc (no formatting there: a bold-only answer is reported)', () => {
    const r = word('numbered.doc');
    expect(r.fatal).toBeUndefined();
    expect(r.questions.map((q) => q.answer)).toEqual([1, 2, 1, 2]);
    expect(r.questions[0].explain?.uz).toContain('Kesh');
    expect(r.errors).toEqual([
      { row: 4, code: 'badAnswer', unit: 'question' }, { row: 5, code: 'badAnswer', unit: 'question' }, { row: 6, code: 'fewOptions', unit: 'question' }]);
  });
  it('a question table in a .doc', () => {
    const r = word('table.doc');
    expect(r.questions).toHaveLength(2);
    expect(r.questions.map((q) => q.answer)).toEqual([1, 0]);
    expect(r.errors).toHaveLength(1);
  });
  it('Russian .doc (Unicode text)', () => {
    const r = word('russian.doc', 'ru');
    expect(r.questions[0].q.ru).toContain('Амир Темур');
    expect(r.questions.map((q) => q.answer)).toEqual([1, 2]);
  });
  it('an RTF file saved with .doc extension', () => {
    const r = word('rtf-as.doc');
    expect(r.questions.map((q) => q.answer)).toEqual([1, 2, 1, 2]);
  });
  it('broken or foreign .doc files are rejected quickly', () => {
    const t0 = Date.now();
    expect(word('broken.doc').fatal).toBe('doc');
    expect(Date.now() - t0).toBeLessThan(500);
    expect(word('notword.doc').fatal).toBe('doc');
  });
});

describe('parseQuizFile routes Word files', () => {
  it('.docx through File', async () => {
    const f = new File([fx('table.docx')], 'test.docx');
    const r = await parseQuizFile(f);
    expect(r.questions).toHaveLength(2);
  });
});

describe('downloadable Word template', () => {
  it('parses back into 3 questions with answers and explanations', () => {
    const u = makeDocxTemplate();
    const r = parseWordFile('docx', u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer);
    expect(r.errors).toEqual([]);
    expect(r.questions.map((q) => q.answer)).toEqual([1, 1, 1]);
    expect(r.questions.filter((q) => q.explain)).toHaveLength(2);
  });
});
