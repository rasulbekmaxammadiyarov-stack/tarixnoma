import { describe, expect, it } from 'vitest';
import type { Resource } from '../src/data/types';
import { visibleIn } from '../src/lib/langFilter';

const base = { id: 'x', grade: 8, track: 'world', tags: [], description: { uz: '', kaa: '' } } as unknown as Resource;
const q = (uz: string, kaa: string, ru = '') => ({ q: { uz, kaa, ru }, options: [{ uz: uz && 'a', kaa: kaa && 'a', ru: ru && 'a' }, { uz: uz && 'b', kaa: kaa && 'b', ru: ru && 'b' }], answer: 0 });

describe('strict language visibility', () => {
  it('a material with a language shows only in that language', () => {
    const r = { ...base, type: 'slides', lang: 'uz', title: { uz: 'Slayd', kaa: 'Slayd', ru: 'Слайд' } } as Resource;
    expect(visibleIn(r, 'uz')).toBe(true);
    expect(visibleIn(r, 'kaa')).toBe(false);
    expect(visibleIn(r, 'ru')).toBe(false);
  });
  it('an all-languages test shows only where it has questions in that language', () => {
    const r = { ...base, type: 'quiz', title: { uz: 'Test', kaa: 'Test', ru: 'Тест' }, quiz: { mcq: [q('Savol?', '')], chrono: [] } } as unknown as Resource;
    expect(visibleIn(r, 'uz')).toBe(true);
    expect(visibleIn(r, 'kaa')).toBe(false);
    expect(visibleIn(r, 'ru')).toBe(false);
  });
  it('an all-languages material without a title in the language is hidden', () => {
    const r = { ...base, type: 'video', title: { uz: 'Video', kaa: '' } } as Resource;
    expect(visibleIn(r, 'kaa')).toBe(false);
    expect(visibleIn(r, 'uz')).toBe(true);
  });
});
