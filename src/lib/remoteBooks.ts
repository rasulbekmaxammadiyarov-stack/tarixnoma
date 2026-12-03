import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { booksFor, type BookEntry, type Grade } from '@/data/types';

/* PDF library in Supabase (`public.books`): approved users read, admins write. */
function cover(v: unknown): BookEntry['cover'] | undefined {
  const c = (v ?? null) as Record<string, unknown> | null;
  if (!c || typeof c.key !== 'string' || !c.key) return undefined;
  return { key: c.key.slice(0, 300), store: c.store === 'local' ? 'local' : 'cloud', mime: typeof c.mime === 'string' ? c.mime : 'image/jpeg', size: Number(c.size) || 0, width: Number(c.width) || 0, height: Number(c.height) || 0, uploadedAt: Number(c.uploadedAt) || 0 };
}
export function validBooks(data: unknown): BookEntry[] {
  if (!Array.isArray(data)) return [];
  const s = (v: unknown, n = 300) => (typeof v === 'string' ? v.slice(0, n) : undefined);
  return data.flatMap((x): BookEntry[] => {
    const o = (x ?? {}) as Record<string, unknown>;
    const f = (o.file ?? {}) as Record<string, unknown>;
    const grade = Number(o.grade) as Grade;
    if (typeof o.id !== 'string' || !(grade >= 5 && grade <= 11) || !booksFor(grade).includes(o.book as BookEntry['book'])) return [];
    if (!['kaa', 'uz', 'ru'].includes(o.lang as string) || !Array.isArray(f.parts) || !f.parts.length) return [];
    return [{
      id: o.id, grade, book: o.book as BookEntry['book'], lang: o.lang as BookEntry['lang'], position: Number(o.position) || 0,
      title: s(o.title) ?? '', author: s(o.author), year: s(o.year, 20), description: s(o.description, 1000),
      ...(Number(o.pageOffset) ? { pageOffset: Math.max(-50, Math.min(500, Math.trunc(Number(o.pageOffset)))) } : {}),
      file: { name: s(f.name) ?? 'book.pdf', size: Number(f.size) || 0, pages: Number(f.pages) || undefined, store: f.store === 'local' ? 'local' : 'cloud', parts: (f.parts as unknown[]).map(String), partSize: Number(f.partSize) || Number(f.size) || 1, uploadedAt: Number(f.uploadedAt) || 0 },
      ...(cover(o.cover) ? { cover: cover(o.cover)! } : {}),
      createdAt: Number(o.createdAt) || 0, updatedAt: Number(o.updatedAt) || 0,
    }];
  });
}
const row = (b: BookEntry) => ({ id: b.id, grade: b.grade, book: b.book, lang: b.lang, position: b.position, data: b, updated_at: new Date().toISOString() });

function make(db: SupabaseClient) { return {
  async fetchAll(): Promise<BookEntry[]> {
    const { data, error } = await db.from('books').select('data').order('position').limit(5000);
    if (error) throw error;
    return validBooks((data as { data: unknown }[]).map((x) => x.data));
  },
  async upsert(list: BookEntry[]) {
    const { error } = await db.from('books').upsert(list.map(row));
    if (error) throw error;
  },
  async remove(id: string) {
    const { error } = await db.from('books').delete().eq('id', id);
    if (error) throw error;
  },
}; }
export const remoteBooks = supabase ? make(supabase) : null;
