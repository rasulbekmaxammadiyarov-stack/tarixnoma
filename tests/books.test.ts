import { describe, expect, it } from 'vitest';
import { validBooks } from '@/lib/remoteBooks';
import { BOOK_MAX_MB, PART_SIZE, validateBook } from '@/lib/bookFiles';

const book = { id: 'b1', grade: 10, book: 'karakalpakstan', lang: 'kaa', position: 0, title: 'T', file: { name: 'a.pdf', size: 92276349, store: 'cloud', parts: ['b1/p1', 'b1/p2', 'b1/p3'], partSize: PART_SIZE, uploadedAt: 1 } };
describe('PDF library', () => {
  it('keeps valid books and drops wrong textbook / language / missing file', () => {
    const r = validBooks([book, { ...book, id: 'b2', grade: 5, book: 'world' }, { ...book, id: 'b3', lang: 'en' }, { ...book, id: 'b4', file: { parts: [] } }]);
    expect(r.map((b) => b.id)).toEqual(['b1']);
    expect(r[0].file.parts).toHaveLength(3);
  });
  it('300 MB limit, 40 MB parts', () => {
    expect(BOOK_MAX_MB).toBe(300);
    expect(Math.ceil((300 * 1024 * 1024) / PART_SIZE)).toBe(8);
  });
  it('validates extension, size and the %PDF header', async () => {
    const f = (body: BlobPart, name = 'k.pdf') => new File([body], name);
    expect(await validateBook(f('%PDF-1.7 …'))).toBeNull();
    expect(await validateBook(f('hello'))).toBe('notPdf');
    expect(await validateBook(f('%PDF-1.7', 'k.docx'))).toBe('type');
    expect(await validateBook(f(''))).toBe('empty');
  });
});
