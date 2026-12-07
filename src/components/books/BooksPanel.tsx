import { lazy, Suspense, useState } from 'react';
import { ArrowDown, ArrowUp, BookOpen, BookPlus, Download, FileText, Library, Loader2, Pencil, ShieldCheck, Trash2 } from 'lucide-react';
import { booksFor, type Book, type BookEntry, type Grade, type Lang } from '@/data/types';
import { useI18n } from '@/i18n';
import { useAuth } from '@/auth/AuthContext';
import { useBooks } from '@/context/books';
import { formatSize } from '@/lib/files';
import { downloadBook, useCoverUrl } from '@/lib/bookFiles';
import { useDialog } from '@/context/dialog';
import { EmptyState } from '../ResourceCard';
import BookEditor from './BookEditor';

const BookReader = lazy(() => import('./BookReader'));
const LANGS: Lang[] = ['kaa', 'uz', 'ru'];
const CODE: Record<Lang, string> = { kaa: 'QQ', uz: 'UZ', ru: 'RU' };

export interface BooksNav { book: Book; setBook: (b: Book) => void; lang: Lang; setLang: (l: Lang) => void; /** both at once (one URL update) */ show: (b: Book, l: Lang) => void }

/** "Darsliklar" of a grade: textbook → language list → PDF books opened in the in-site reader. */
export default function BooksPanel({ grade, nav }: { grade: Grade; nav: BooksNav }) {
  const { t } = useI18n();
  const { isAdmin } = useAuth();
  const { list, count, move, remove } = useBooks();
  const [editing, setEditing] = useState<{ book?: BookEntry } | null>(null);
  const [reading, setReading] = useState<BookEntry | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const { toast } = useDialog();
  const save = async (b: BookEntry) => {
    if (saving) return;
    setSaving(b.id);
    try { await downloadBook(b.file); } catch { toast(t('files.up_network'), 'error'); } finally { setSaving(null); }
  };
  const books = booksFor(grade);
  const book = books.includes(nav.book) ? nav.book : books[0];
  const items = list(grade, book, nav.lang);

  return (
    <div data-books-panel>
      {editing && isAdmin && <BookEditor initial={editing.book} defaults={{ grade, book, lang: nav.lang }} onClose={() => setEditing(null)}
        onSaved={(saved) => { if (saved.grade === grade && (saved.lang !== nav.lang || saved.book !== book)) nav.show(saved.book, saved.lang); }} />}
      {reading && (
        <Suspense fallback={<div className="fixed inset-0 z-50 grid place-items-center bg-navy-900/50"><Loader2 className="animate-spin text-parchment" size={36} /></div>}>
          <BookReader book={reading} onClose={() => setReading(null)} />
        </Suspense>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={t('topics.book')}>
          {books.map((b) => (
            <button key={b} role="radio" aria-checked={book === b} onClick={() => nav.setBook(b)} data-books-book={b}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition ${book === b ? 'border-navy bg-navy text-parchment' : 'border-parchment-400 bg-parchment-50 text-navy hover:border-bronze'}`}>
              <BookOpen size={15} />{t(`topics.book_${b}`)}
              <span className={`tnum rounded-full px-1.5 text-xs ${book === b ? 'bg-bronze text-white' : 'bg-parchment-200'}`}>{count(grade, b, nav.lang)}</span>
            </button>
          ))}
        </div>
        <span className="flex-1" />
        {isAdmin && <button className="btn-gold !py-1.5" onClick={() => setEditing({})} data-add-book><BookPlus size={16} />{t('books.add')}</button>}
      </div>

      {/* each language keeps its own list of books */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-navy-500">{t('books.listLang')}:</span>
        <div className="flex max-w-full flex-wrap gap-0.5 rounded-lg border border-parchment-300 bg-parchment-100 p-0.5" role="radiogroup" aria-label={t('books.listLang')}>
          {LANGS.map((l) => (
            <button key={l} role="radio" aria-checked={nav.lang === l} onClick={() => nav.setLang(l)} data-books-lang={l}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-sm font-semibold transition ${nav.lang === l ? 'bg-navy text-parchment shadow' : 'text-navy-500 hover:text-navy'}`}>
              {t(`files.lang_${l}`)}<span className={`tnum rounded-full px-1.5 text-[11px] ${nav.lang === l ? 'bg-bronze text-white' : 'bg-parchment-200'}`}>{count(grade, book, l)}</span>
            </button>
          ))}
        </div>
      </div>

      <h2 className="mt-5 flex items-center gap-2 font-display text-2xl font-semibold text-navy">
        <Library size={22} className="text-bronze" />{t('books.listTitle', { book: t(`topics.book_${book}`), lang: t(`files.lang_${nav.lang}`) })}
      </h2>
      {!isAdmin && <p className="mt-1 flex items-center gap-1.5 text-xs text-navy-500"><ShieldCheck size={14} />{t('books.protectedNote')}</p>}

      {items.length === 0 ? (
        <div className="mt-3"><EmptyState title={t('books.empty')} hint={isAdmin ? t('books.emptyAdmin') : t('books.emptyHint')} /></div>
      ) : (
        <ol className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((b, i) => (
            <li key={b.id} className="card group flex overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lift" data-book={b.id}>
              <div className="flex min-w-0 flex-1 flex-col">
                <button className="flex min-w-0 flex-1 gap-3 p-3 pb-2 text-left" onClick={() => setReading(b)} aria-label={`${t('books.open')}: ${b.title}`}>
                  <CoverThumb b={b} />
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-3 font-display text-lg font-semibold leading-snug text-navy group-hover:text-bronze-dark" data-book-title-text>{b.title}</span>
                    {(b.author || b.year) && <span className="mt-0.5 block truncate text-sm text-navy-500">{[b.author, b.year].filter(Boolean).join(', ')}</span>}
                    <span className="tnum mt-1.5 block text-xs text-navy-500">{[b.file.pages ? t('books.pages', { n: b.file.pages }) : '', formatSize(b.file.size)].filter(Boolean).join(' · ')}</span>
                    {b.description && <span className="mt-1 line-clamp-2 block text-xs text-navy-500">{b.description}</span>}
                  </span>
                </button>
                <div className="flex flex-wrap gap-2 px-3 pb-3">
                  <button className="btn-outline !px-2.5 !py-1 text-xs" onClick={() => setReading(b)}><BookOpen size={13} />{t('books.open')}</button>
                  <button className="btn-gold !px-2.5 !py-1 text-xs" onClick={() => void save(b)} disabled={saving === b.id} data-book-card-download>
                    {saving === b.id ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}{t('common.download')}
                  </button>
                </div>
              </div>
              {isAdmin && (
                <div className="flex shrink-0 flex-col justify-center gap-0.5 border-l border-parchment-300 px-1.5" data-book-admin>
                  <button className="rounded p-1 text-navy-500 hover:bg-parchment-200 disabled:opacity-30" disabled={i === 0} onClick={() => move(b, -1)} aria-label={t('common.moveUp')} title={t('common.moveUp')}><ArrowUp size={15} /></button>
                  <button className="rounded p-1 text-navy-500 hover:bg-parchment-200 disabled:opacity-30" disabled={i === items.length - 1} onClick={() => move(b, 1)} aria-label={t('common.moveDown')} title={t('common.moveDown')}><ArrowDown size={15} /></button>
                  <button className="rounded p-1 text-navy-500 hover:bg-parchment-200" onClick={() => setEditing({ book: b })} aria-label={t('common.edit')} title={t('common.edit')}><Pencil size={15} /></button>
                  <button className="rounded p-1 text-navy-500 hover:bg-red-50 hover:text-red-600" onClick={() => void remove(b)} aria-label={t('common.delete')} title={t('common.delete')}><Trash2 size={15} /></button>
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/**
 * Book card cover: the uploaded front-cover picture (3:4 frame, object-cover, not draggable, no
 * context menu) or the default drawn cover while loading / when there is none.
 */
function CoverThumb({ b }: { b: BookEntry }) {
  const { t } = useI18n();
  const url = useCoverUrl(b.cover);
  const [failed, setFailed] = useState(false);
  const show = url && !failed;
  return (
    <span className="relative h-32 w-24 shrink-0 overflow-hidden rounded-md shadow-md ring-1 ring-black/10" data-cover={show ? 'image' : 'default'}
      onContextMenu={(e) => e.preventDefault()}>
      {show ? (
        <>
          <img src={url} alt={t('books.coverOf', { title: b.title })} className="pointer-events-none h-full w-full select-none object-cover" draggable={false} onError={() => setFailed(true)} />
          {/* book-spine shading over the picture */}
          <span className="absolute inset-y-0 left-0 w-2 bg-gradient-to-r from-black/35 to-transparent" />
          <span className="absolute bottom-1.5 right-1.5 rounded bg-black/55 px-1 font-crest text-[10px] text-parchment">{CODE[b.lang]}</span>
        </>
      ) : (
        <span className="grid h-full w-full place-items-center bg-gradient-to-br from-navy via-navy-800 to-[#4A1D0A] text-parchment">
          <span className="absolute inset-y-0 left-0 w-2 bg-bronze/80" />
          <FileText size={30} className="text-bronze-light" />
          <span className="absolute bottom-1.5 right-1.5 rounded bg-black/40 px-1 font-crest text-[10px]">{CODE[b.lang]}</span>
          <span className="absolute left-3 top-1.5 font-crest text-[10px] text-parchment/70">{t('grade.label', { n: b.grade })}</span>
        </span>
      )}
    </span>
  );
}
