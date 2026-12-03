import { describe, expect, it } from 'vitest';
import { validTopics } from '@/data/topicList';
import { validBooks } from '@/lib/remoteBooks';

const topic = { id: 't1', grade: 8, book: 'uzbekistan', position: 0, title: { uz: 'A', kaa: '', ru: '' }, description: { uz: '', kaa: '', ru: '' } };
const book = { id: 'b1', grade: 8, book: 'uzbekistan', lang: 'uz', position: 0, title: 'K', file: { name: 'k.pdf', size: 10, parts: ['p'], store: 'local' } };

describe('textbook page of a topic', () => {
  it('keeps a valid page, drops empty / wrong ones', () => {
    expect(validTopics([{ ...topic, bookPage: 14 }])![0].bookPage).toBe(14);
    expect(validTopics([{ ...topic, bookPage: '27' }])![0].bookPage).toBe(27);
    for (const bad of [undefined, 0, -3, 'abc', null]) expect(validTopics([{ ...topic, bookPage: bad }])![0]).not.toHaveProperty('bookPage');
  });
  it('book page offset survives saving and is limited', () => {
    expect(validBooks([{ ...book, pageOffset: 2 }])[0].pageOffset).toBe(2);
    expect(validBooks([book])[0]).not.toHaveProperty('pageOffset');
    expect(validBooks([{ ...book, pageOffset: 99999 }])[0].pageOffset).toBe(500);
  });
});
