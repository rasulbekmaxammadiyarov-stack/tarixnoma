import type { BookEntry } from '@/data/types';
import { BLOCK, bookSource } from './bookFiles';
import { openRange, type PdfDoc } from './pdfRange';

/*
 * Open textbooks stay open for the session: the last two books are kept as live pdf.js documents, so a second
 * "go to page" click (another topic, the same book) jumps at once — no new download, no new parsing.
 */
const MAX_OPEN = 2;
const docs = new Map<string, Promise<PdfDoc>>();
const keyOf = (b: BookEntry) => `${b.id}|${b.file.parts.join('|')}`;

export function openBook(book: BookEntry): Promise<PdfDoc> {
  const k = keyOf(book);
  const hit = docs.get(k);
  if (hit) { docs.delete(k); docs.set(k, hit); return hit; }
  const read = bookSource(book.file);
  const size = book.file.size;
  // the cross-reference table sits at the end of most PDFs: fetch the tail together with the head
  if (book.file.store === 'cloud' && size > BLOCK) void read(Math.max(0, size - BLOCK), size).catch(() => {});
  const p = openRange(size, read);
  p.catch(() => { if (docs.get(k) === p) docs.delete(k); });
  docs.set(k, p);
  while (docs.size > MAX_OPEN) {
    const [oldKey, old] = docs.entries().next().value as [string, Promise<PdfDoc>];
    docs.delete(oldKey);
    void old.then((d) => d.destroy()).catch(() => {});
  }
  return p;
}

/** Quietly get a book (and one page of it) ready in the background; errors are ignored. */
export function warmBook(book: BookEntry, page?: number) {
  void openBook(book).then((d) => (page ? d.getPage(Math.min(Math.max(1, page), d.numPages)) : null)).catch(() => {});
}

/** forget an open book (after its file was replaced or deleted) */
export function closeBook(book: BookEntry) {
  const k = keyOf(book); const p = docs.get(k);
  if (p) { docs.delete(k); void p.then((d) => d.destroy()).catch(() => {}); }
}
