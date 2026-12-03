import { useRef, useState, type FormEvent } from 'react';
import { BookPlus, FileUp, ImagePlus, Pencil, Save, Trash2, TriangleAlert, Upload, X } from 'lucide-react';
import { booksFor, GRADES, type Book, type BookEntry, type BookFile, type Grade, type Lang } from '@/data/types';
import { useI18n } from '@/i18n';
import { useDialog } from '@/context/dialog';
import { useBooks } from '@/context/books';
import { BOOK_MAX_MB, COVER_MAX_MB, deleteBookFile, deleteCover, prepareCover, uploadBook, uploadCover, useCoverUrl, validateBook, type BookError } from '@/lib/bookFiles';
import type { BookCover } from '@/data/types';
import { formatSize } from '@/lib/files';
import Modal from '../Modal';

/** Add / edit a PDF book (admin only). A new file is required for a new book and optional when editing. */
export default function BookEditor({ initial, defaults, onClose, onSaved }: { initial?: BookEntry; defaults: { grade: Grade; book: Book; lang: Lang }; onClose: () => void; onSaved?: (b: BookEntry) => void }) {
  const { t } = useI18n();
  const { toast } = useDialog();
  const { save } = useBooks();
  const [grade, setGrade] = useState<Grade>(initial?.grade ?? defaults.grade);
  const [book, setBook] = useState<Book>(initial?.book ?? defaults.book);
  const [lang, setLang] = useState<Lang>(initial?.lang ?? defaults.lang);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [author, setAuthor] = useState(initial?.author ?? '');
  const [year, setYear] = useState(initial?.year ?? '');
  const [desc, setDesc] = useState(initial?.description ?? '');
  // which PDF page is the book's printed page 1 (stored as an offset); topic page badges open the right page with it
  const [firstPage, setFirstPage] = useState(String((initial?.pageOffset ?? 0) + 1));
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ p: number; part: number; parts: number } | null>(null);
  const abort = useRef<AbortController | null>(null);
  // cover: keep the current one, a newly chosen (already resized) picture, or removed
  const [cover, setCover] = useState<{ kind: 'keep' } | { kind: 'new'; blob: Blob; width: number; height: number; preview: string } | { kind: 'removed' }>({ kind: 'keep' });
  const [coverErr, setCoverErr] = useState<string | null>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const currentCover = useCoverUrl(initial?.cover);
  const coverPreview = cover.kind === 'new' ? cover.preview : cover.kind === 'keep' ? currentCover : null;
  const pickCover = async (f?: File | null) => {
    setCoverErr(null);
    if (coverInput.current) coverInput.current.value = '';
    if (!f) return;
    const res = await prepareCover(f);
    if (typeof res === 'string') { setCoverErr(t(`books.cover_${res}`, { mb: COVER_MAX_MB, size: formatSize(f.size) })); return; }
    if (cover.kind === 'new') URL.revokeObjectURL(cover.preview);
    setCover({ kind: 'new', ...res, preview: URL.createObjectURL(res.blob) });
  };
  const input = useRef<HTMLInputElement>(null);
  const books = booksFor(grade);
  const id = useRef(initial?.id ?? `book-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`).current;

  const errText = (code: BookError | string, f?: File) => t(`books.err_${['type', 'size', 'empty', 'notPdf', 'network', 'denied', 'storage', 'cancelled'].includes(code) ? code : 'unknown'}`, { mb: BOOK_MAX_MB, size: f ? formatSize(f.size) : '' });

  const pick = async (f?: File | null) => {
    setError(null); setPages(null); setFile(null);
    if (!f) return;
    const bad = await validateBook(f);
    if (bad) { setError(errText(bad, f)); if (input.current) input.current.value = ''; return; }
    const { countPages } = await import('@/lib/pdfRange');
    const n = await countPages(f);
    if (n === null) { setError(errText('notPdf', f)); if (input.current) input.current.value = ''; return; }
    setFile(f); setPages(n);
    if (!title.trim()) setTitle(f.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim());
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (progress) return;
    if (!title.trim()) { setError(t('books.titleRequired')); return; }
    if (!initial && !file) { setError(t('books.fileRequired')); return; }
    setError(null);
    let stored: BookFile | undefined = initial?.file;
    // the cover first (small); if the PDF upload then fails, the new cover is removed again
    let newCover: BookCover | undefined;
    if (cover.kind === 'new') {
      try { newCover = await uploadCover(id, cover); } catch (err) { setError(t(`books.cover_${(err as Error).message === 'denied' ? 'denied' : (err as Error).message === 'network' ? 'network' : 'unknown'}`, { mb: COVER_MAX_MB, size: '' })); return; }
    }
    if (file) {
      abort.current = new AbortController();
      setProgress({ p: 0, part: 1, parts: 1 });
      try {
        stored = { ...(await uploadBook(id, file, (p, part, parts) => setProgress({ p, part, parts }), abort.current.signal)), pages: pages ?? undefined };
      } catch (err) {
        setProgress(null);
        if (newCover) void deleteCover(newCover);
        setError(errText((err as Error).message, file));
        return;
      }
      setProgress(null);
    }
    const target = books.includes(book) ? book : books[0];
    const finalCover = cover.kind === 'new' ? newCover : cover.kind === 'removed' ? undefined : initial?.cover;
    const saved = save({ id, grade, book: target, lang, title: title.trim(), author: author.trim() || undefined, year: year.trim() || undefined, description: desc.trim() || undefined, pageOffset: Math.max(-50, Math.min(500, (Number(firstPage) || 1) - 1)) || undefined, file: stored!, ...(finalCover ? { cover: finalCover } : {}) });
    // the old cover goes once the new state is saved
    if (initial?.cover && cover.kind !== 'keep') void deleteCover(initial.cover);
    // the replaced file is removed only after the new one is saved
    if (file && initial?.file) void deleteBookFile(initial.file);
    toast(t(initial ? 'books.saved' : 'books.added'));
    onSaved?.(saved);
    onClose();
  };

  const close = () => { if (progress) abort.current?.abort(); else onClose(); };

  return (
    <Modal title={<span className="flex items-center gap-2">{initial ? <Pencil size={20} className="text-bronze" /> : <BookPlus size={20} className="text-bronze" />}{t(initial ? 'books.editTitle' : 'books.newTitle')}</span>}
      subtitle={t('books.editorHint')} onClose={close} size="lg">
      <form onSubmit={submit} className="space-y-4 p-4 sm:p-6" noValidate data-book-editor>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block"><span className="label">{t('upload.grade')}</span>
            <select className="input" value={grade} disabled={!!progress} onChange={(e) => { const g = Number(e.target.value) as Grade; setGrade(g); if (!booksFor(g).includes(book)) setBook(booksFor(g)[0]); }} data-book-grade>
              {GRADES.map((g) => <option key={g} value={g}>{t('grade.label', { n: g })}</option>)}
            </select>
          </label>
          <label className="block"><span className="label">{t('topics.book')}</span>
            <select className="input" value={books.includes(book) ? book : books[0]} disabled={!!progress} onChange={(e) => setBook(e.target.value as Book)} data-book-book>
              {books.map((b) => <option key={b} value={b}>{t(`topics.book_${b}`)}</option>)}
            </select>
          </label>
          <label className="block"><span className="label">{t('books.listLang')}</span>
            <select className="input" value={lang} disabled={!!progress} onChange={(e) => setLang(e.target.value as Lang)} data-book-lang>
              {(['kaa', 'uz', 'ru'] as Lang[]).map((l) => <option key={l} value={l}>{t(`files.lang_${l}`)}</option>)}
            </select>
          </label>
        </div>
        <label className="block"><span className="label">{t('books.titleField')} *</span>
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} disabled={!!progress} data-book-title />
        </label>
        <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
          <label className="block"><span className="label">{t('books.author')}</span><input className="input" value={author} onChange={(e) => setAuthor(e.target.value)} disabled={!!progress} /></label>
          <label className="block"><span className="label">{t('books.year')}</span><input className="input tnum" value={year} onChange={(e) => setYear(e.target.value.slice(0, 20))} disabled={!!progress} /></label>
        </div>
        <label className="block">
          <span className="label">{t('books.firstPage')}</span>
          <input className="input tnum !w-28" inputMode="numeric" value={firstPage} onChange={(e) => setFirstPage(e.target.value.replace(/\D/g, '').slice(0, 3))} disabled={!!progress} data-book-first-page />
          <span className="mt-1 block text-xs text-navy-500">{t('books.firstPageHint')}</span>
        </label>
        <label className="block"><span className="label">{t('books.description')}</span>
          <textarea className="input resize-y" rows={2} value={desc} onChange={(e) => setDesc(e.target.value)} disabled={!!progress} />
        </label>

        <div data-cover-field>
          <span className="label">{t('books.cover')}</span>
          <input ref={coverInput} type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => void pickCover(e.target.files?.[0])} data-cover-file />
          <div className="flex items-center gap-4 rounded-xl border-2 border-dashed border-parchment-400 bg-parchment-50 p-3">
            <div className="relative h-32 w-24 shrink-0 overflow-hidden rounded-md bg-parchment-200 shadow">
              {coverPreview
                ? <img src={coverPreview} alt="" className="h-full w-full object-cover" draggable={false} data-cover-preview />
                : <div className="grid h-full w-full place-items-center bg-gradient-to-br from-navy via-navy-800 to-[#4A1D0A] text-[10px] font-semibold text-parchment/70">{t('books.noCover')}</div>}
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <p className="text-xs text-navy-500">{t('books.coverRules', { mb: COVER_MAX_MB })}</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-outline !py-1.5" onClick={() => coverInput.current?.click()} disabled={!!progress}><ImagePlus size={15} />{t(coverPreview ? 'books.coverReplace' : 'books.coverChoose')}</button>
                {coverPreview && <button type="button" className="btn-ghost !py-1.5 text-red-700 hover:bg-red-50" onClick={() => { if (cover.kind === 'new') URL.revokeObjectURL(cover.preview); setCover(initial?.cover ? { kind: 'removed' } : { kind: 'keep' }); }} disabled={!!progress} data-cover-remove><Trash2 size={15} />{t('books.coverRemove')}</button>}
              </div>
              {cover.kind === 'new' && <p className="tnum text-xs text-emerald-700" data-cover-ready>{t('books.coverReady', { w: cover.width, h: cover.height, size: formatSize(cover.blob.size) })}</p>}
              {cover.kind === 'removed' && <p className="text-xs text-amber-700">{t('books.coverWillRemove')}</p>}
              {coverErr && <p className="flex items-start gap-1 text-xs font-medium text-red-700" role="alert" data-cover-error><TriangleAlert size={14} className="mt-0.5 shrink-0" />{coverErr}</p>}
            </div>
          </div>
        </div>

        <div>
          <span className="label">{t('books.file')}{initial ? '' : ' *'}</span>
          <input ref={input} type="file" accept=".pdf,application/pdf" className="sr-only" onChange={(e) => void pick(e.target.files?.[0])} data-book-file />
          {progress ? (
            <div className="rounded-xl border-2 border-dashed border-bronze bg-bronze-pale/50 p-4" role="progressbar" aria-valuenow={Math.round(progress.p * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={t('files.uploading')} data-book-progress>
              <p className="mb-2 flex flex-wrap items-center gap-2 text-sm font-semibold text-navy">
                <Upload size={16} className="animate-bounce text-bronze" />{t('files.uploading')} <span className="tnum">{Math.round(progress.p * 100)}%</span>
                <span className="tnum text-xs font-normal text-navy-500">{formatSize(Math.round(progress.p * (file?.size ?? 0)))} / {formatSize(file?.size ?? 0)}{progress.parts > 1 ? ` · ${t('books.part', { n: progress.part, total: progress.parts })}` : ''}</span>
              </p>
              <div className="h-3 overflow-hidden rounded-full bg-parchment-300"><div className="h-full rounded-full bg-bronze transition-all" style={{ width: `${Math.max(2, progress.p * 100)}%` }} /></div>
              <p className="mt-2 text-xs text-navy-500">{t('books.keepOpen')}</p>
              <button type="button" className="btn-ghost mt-1 !px-2 !py-1 text-red-700" onClick={() => abort.current?.abort()} data-book-cancel><X size={14} />{t('books.cancelUpload')}</button>
            </div>
          ) : (
            <div className="rounded-xl border-2 border-dashed border-parchment-400 bg-parchment-50 px-4 py-4 text-center">
              {file ? (
                <p className="text-sm font-semibold text-navy" data-book-picked>{file.name} · <span className="tnum">{formatSize(file.size)}</span>{pages ? ` · ${t('books.pages', { n: pages })}` : ''}</p>
              ) : initial ? (
                <p className="text-sm text-navy-500">{initial.file.name} · <span className="tnum">{formatSize(initial.file.size)}</span></p>
              ) : null}
              <button type="button" className="btn-gold mt-2" onClick={() => input.current?.click()}><FileUp size={16} />{t(file || initial ? 'files.replace' : 'files.choose')}</button>
              <p className="mt-2 text-xs text-navy-500">{t('books.rules', { mb: BOOK_MAX_MB })}</p>
            </div>
          )}
        </div>
        {error && <p className="flex items-start gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700" role="alert" data-book-error><TriangleAlert size={16} className="mt-0.5 shrink-0" />{error}</p>}

        <div className="flex justify-end gap-2 border-t border-parchment-300 pt-4">
          <button type="button" className="btn-ghost" onClick={close}>{progress ? t('books.cancelUpload') : t('common.cancel')}</button>
          <button type="submit" className="btn-gold" disabled={!!progress}><Save size={16} />{t(initial ? 'editor.save' : 'books.add')}</button>
        </div>
      </form>
    </Modal>
  );
}
