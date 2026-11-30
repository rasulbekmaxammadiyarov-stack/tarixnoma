import { describe, expect, it } from 'vitest';
import { builtinTopics, missingLangs, pick, topicsOf, validTopics } from '@/data/topicList';
import { booksFor } from '@/data/types';

describe('topic lists', () => {
  const list = builtinTopics();
  it('every curriculum topic is seeded with all three languages', () => {
    expect(list).toHaveLength(28);
    expect(list.every((t) => t.title.uz && t.title.kaa && t.title.ru)).toBe(true);
  });
  it('positions are 0..n-1 inside each grade + textbook; Karakalpakstan has its own textbook', () => {
    for (const g of [5, 6, 7, 8, 9, 10, 11] as const) for (const b of booksFor(g)) {
      expect(topicsOf(list, g, b).map((t) => t.position)).toEqual(topicsOf(list, g, b).map((_, i) => i));
    }
    expect(topicsOf(list, 11, 'karakalpakstan').map((t) => t.id)).toEqual(['g11-karakalpakstan']);
    expect(topicsOf(list, 5, 'general')).toHaveLength(4);
  });
  it('display falls back between languages, saving never does', () => {
    const t3 = { uz: 'Mavzu', kaa: '', ru: '' };
    expect(pick(t3, 'kaa')).toBe('Mavzu');
    expect(missingLangs(t3)).toEqual(['kaa', 'ru']);
  });
  it('rejects malformed topics (wrong textbook for the grade, bad grade)', () => {
    const ok = validTopics([{ id: 'a', grade: 8, book: 'karakalpakstan', position: 0, title: { uz: 'x' }, description: {} }, { id: 'b', grade: 5, book: 'world', title: {} }, { id: 'c', grade: 3, book: 'general' }]);
    expect(ok?.map((t) => t.id)).toEqual(['a']);
    expect(ok?.[0].title).toEqual({ uz: 'x', kaa: '', ru: '' });
  });
});
