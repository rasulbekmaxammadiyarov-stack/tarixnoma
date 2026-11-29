import { describe, expect, it } from 'vitest';
import { parseCsv, parseJson, parseTable } from '@/lib/quizImport';

describe('CSV / JSON test import (unchanged behaviour)', () => {
  it('CSV with ; delimiter, quoted cells and 3 languages', () => {
    const r = parseTable(parseCsv('﻿question_uz;question_kaa;question_ru;A;B;C;D;answer\n"1991; voqea?";1991 waqıya?;Событие?;Mustaqillik;Konstitutsiya;So‘m;BMT;A\n'));
    expect(r.questions).toHaveLength(1);
    expect(r.questions[0].q).toEqual({ uz: '1991; voqea?', kaa: '1991 waqıya?', ru: 'Событие?' });
  });
  it('JSON: letters / 1-based numbers, and TarixNoma export (0-based)', () => {
    expect(parseJson('{"questions":[{"question":"S?","options":["a","b"],"answer":"B"}]}').questions[0].answer).toBe(1);
    expect(parseJson('[{"question":"S?","options":["a","b","c"],"answer":2}]').questions[0].answer).toBe(1);
    expect(parseJson('{"quiz":{"mcq":[{"q":{"uz":"S","kaa":"S"},"options":[{"uz":"a","kaa":"a"},{"uz":"b","kaa":"b"}],"answer":0}]}}').questions[0].answer).toBe(0);
  });
  it('missing header row is reported', () => {
    expect(parseTable([['x', 'y'], ['1', '2']]).fatal).toBe('noHeader');
  });
});
