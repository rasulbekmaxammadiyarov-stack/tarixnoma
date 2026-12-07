import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Book, BookEntry, Grade, Lang } from '@/data/types';
import { remoteBooks, validBooks } from '@/lib/remoteBooks';
import { deleteBookFile, deleteCover } from '@/lib/bookFiles';
import { useAuth } from '@/auth/AuthContext';
import { debounce, mergeStable, useLiveTable } from '@/lib/liveSync';
import { useI18n } from '@/i18n';
import { useDialog } from './dialog';

/*
 * PDF textbook library ("Darsliklar"): per grade, textbook and language (each language has its own
 * list). Metadata: localStorage (local mode) or Supabase `books` (cloud). Only admins change it.
 */
const KEY = 'tarixnoma.books';
const CLOUD_KEY = 'tarixnoma.cloud.books';
const read = (k: string) => { try { return validBooks(JSON.parse(localStorage.getItem(k) ?? '[]')); } catch { return []; } };

interface BooksValue {
  books: BookEntry[];
  list: (grade: Grade, book: Book, lang: Lang) => BookEntry[];
  count: (grade: Grade, book?: Book, lang?: Lang) => number;
  save: (b: Omit<BookEntry, 'position' | 'createdAt' | 'updatedAt'> & { position?: number }) => BookEntry;
  move: (b: BookEntry, dir: -1 | 1) => void;
  remove: (b: BookEntry) => Promise<boolean>;
}
const Ctx = createContext<BooksValue | null>(null);
export function useBooks() { const v = useContext(Ctx); if (!v) throw new Error('useBooks outside BooksProvider'); return v; }

const sortB = (l: BookEntry[]) => [...l].sort((a, b) => a.position - b.position || a.createdAt - b.createdAt);

export function BooksProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const { confirm, toast } = useDialog();
  const cloud = !!remoteBooks;
  const [books, setBooks] = useState<BookEntry[]>(() => read(cloud ? CLOUD_KEY : KEY));
  const ref = useRef(books); ref.current = books;
  const commit = (next: BookEntry[]) => { ref.current = next; setBooks(next); };
  useEffect(() => { try { localStorage.setItem(cloud ? CLOUD_KEY : KEY, JSON.stringify(books)); } catch { /* ignore */ } }, [books, cloud]);

  useEffect(() => {
    if (!remoteBooks || !user) return;
    let live = true;
    remoteBooks.fetchAll().then((rows) => { if (live) commit(rows); }).catch(() => live && toast(t('remote.loadError'), 'error'));
    return () => { live = false; };
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // live: any change on public.books (or a drift seen by the version check) → silent refetch
  const refetch = useMemo(() => debounce(() => {
    remoteBooks?.fetchAll().then((rows) => setBooks((old) => { const next = mergeStable(old, rows); ref.current = next; return next; })).catch(() => undefined);
  }), []);
  useLiveTable('books', cloud && !!user, user?.id ?? '', refetch, refetch);

  const push = useCallback((job: () => Promise<unknown>) => { if (remoteBooks) job().catch(() => toast(t('remote.saveError'), 'error')); }, [t, toast]);
  const group = (l: BookEntry[], b: Pick<BookEntry, 'grade' | 'book' | 'lang'>) => sortB(l.filter((x) => x.grade === b.grade && x.book === b.book && x.lang === b.lang));

  const save = useCallback<BooksValue['save']>((input) => {
    const list = ref.current;
    const old = list.find((x) => x.id === input.id);
    const same = old && old.grade === input.grade && old.book === input.book && old.lang === input.lang;
    const position = same ? old.position : Math.max(-1, ...group(list, input).filter((x) => x.id !== input.id).map((x) => x.position)) + 1;
    const now = Date.now();
    const saved: BookEntry = { ...input, position, createdAt: old?.createdAt ?? now, updatedAt: now };
    commit(old ? list.map((x) => (x.id === saved.id ? saved : x)) : [...list, saved]);
    push(() => remoteBooks!.upsert([saved]));
    return saved;
  }, [push]);

  const move = useCallback((b: BookEntry, dir: -1 | 1) => {
    const list = ref.current;
    const g = group(list, b);
    const i = g.findIndex((x) => x.id === b.id), j = i + dir;
    if (i < 0 || j < 0 || j >= g.length) return;
    [g[i], g[j]] = [g[j], g[i]];
    const changed = g.flatMap((x, k) => (x.position === k ? [] : [{ ...x, position: k, updatedAt: Date.now() }]));
    const byId = new Map(changed.map((x) => [x.id, x]));
    commit(list.map((x) => byId.get(x.id) ?? x));
    if (changed.length) push(() => remoteBooks!.upsert(changed));
  }, [push]);

  const remove = useCallback(async (b: BookEntry) => {
    const yes = await confirm({ title: t('books.deleteTitle'), message: t('books.deleteText'), hint: `«${b.title}»`, confirmLabel: t('common.delete'), danger: true });
    if (!yes) return false;
    commit(ref.current.filter((x) => x.id !== b.id));
    push(() => remoteBooks!.remove(b.id));
    void deleteBookFile(b.file);
    void deleteCover(b.cover);
    toast(t('books.deleted'));
    return true;
  }, [confirm, push, t, toast]);

  const value = useMemo<BooksValue>(() => ({
    books,
    list: (grade, book, lang) => group(books, { grade, book, lang }),
    count: (grade, book, lang) => books.filter((x) => x.grade === grade && (!book || x.book === book) && (!lang || x.lang === lang)).length,
    save, move, remove,
  }), [books, save, move, remove]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
