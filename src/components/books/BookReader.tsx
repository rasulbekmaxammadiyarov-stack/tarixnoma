import { useCallback, useEffect, useRef, useState } from 'react';
import { useProtectedView } from '@/lib/security';
import { ChevronLeft, ChevronRight, Download, Loader2, Maximize2, Minimize2, MoveHorizontal, StretchVertical, ZoomIn, ZoomOut } from 'lucide-react';
import type { BookEntry } from '@/data/types';
import { useI18n } from '@/i18n';
import { bookBlob, bookSource } from '@/lib/bookFiles';
import { openRange, type PdfDoc } from '@/lib/pdfRange';
import { formatSize } from '@/lib/files';
import Modal, { useFullscreen } from '../Modal';
import FileProblem from '../viewers/FileProblem';

/**
 * In-site book reader: one page at a time on a canvas, loaded by byte ranges. No text layer (no
 * copying), no browser PDF toolbar (no print), right-click blocked. Everyone who may open a textbook can save it.
 */
export default function BookReader({ book, onClose, initialPage }: { book: BookEntry; onClose: () => void; initialPage?: number }) {
  const { t } = useI18n();
  useProtectedView();
  const [doc, setDoc] = useState<PdfDoc | null>(null);
  const [err, setErr] = useState<string | null>(null);
  // opened from a topic's page badge: straight to that page (pages load by byte ranges, so a big PDF is not read up to it)
  const start = Math.max(1, Math.floor(initialPage ?? 1));
  const [page, setPage] = useState(start);
  const [fit, setFit] = useState<'width' | 'page'>('page');
  const [zoom, setZoom] = useState(1);
  const [busy, setBusy] = useState(false);
  const [pageInput, setPageInput] = useState(String(start));
  const [dl, setDl] = useState<'idle' | 'working'>('idle');
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const fs = useFullscreen<HTMLDivElement>();
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    let live = true; let opened: PdfDoc | null = null;
    openRange(book.file.size, bookSource(book.file))
      .then((d) => { opened = d; if (live) setDoc(d); else void d.destroy(); })
      .catch((e: Error) => live && setErr(e?.message === 'denied' || e?.message === 'missing' ? e.message : 'pdf'));
    return () => { live = false; void opened?.destroy(); };
  }, [book.id, book.file.parts.join('|')]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = stage.current; if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el); return () => ro.disconnect();
  }, [doc]);

  useEffect(() => {
    if (!doc || !canvas.current || !size.w || page > doc.numPages) return;
    let cancelled = false; let task: { cancel: () => void; promise: Promise<unknown> } | null = null;
    setBusy(true);
    void doc.getPage(page).then((p) => {
      if (cancelled) return;
      const base = p.getViewport({ scale: 1 });
      const availH = fs.isFs ? size.h : Math.max(320, window.innerHeight - 230);
      const fitScale = fit === 'width' ? (size.w - 8) / base.width : Math.min((size.w - 8) / base.width, availH / base.height);
      const scale = fitScale * zoom;
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const vp = p.getViewport({ scale: scale * dpr });
      const c = canvas.current!;
      c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
      c.style.width = `${Math.floor(vp.width / dpr)}px`; c.style.height = `${Math.floor(vp.height / dpr)}px`;
      task = p.render({ canvasContext: c.getContext('2d')!, viewport: vp });
      task.promise.then(() => { if (!cancelled) setBusy(false); }).catch(() => {});
    }).catch(() => !cancelled && setErr('pdf'));
    return () => { cancelled = true; task?.cancel(); };
  }, [doc, page, size, fit, zoom, fs.isFs]);

  const pages = doc?.numPages ?? book.file.pages ?? 0;
  // a page past the end of the file (wrong number typed for the topic) → the last page
  useEffect(() => { if (doc && page > doc.numPages) { setPage(doc.numPages); setPageInput(String(doc.numPages)); } }, [doc]); // eslint-disable-line react-hooks/exhaustive-deps
  const go = useCallback((p: number) => { const n = Math.min(Math.max(1, p), pages || 1); setPage(n); setPageInput(String(n)); stage.current?.scrollTo({ top: 0 }); }, [pages]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (['ArrowRight', 'PageDown'].includes(e.key)) { e.preventDefault(); go(page + 1); }
      if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); go(page - 1); }
      if (e.key === 'Home') go(1);
      if (e.key === 'End') go(pages);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, page, pages]);

  const download = async () => {
    setDl('working');
    try {
      const blob = await bookBlob(book.file);
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = book.file.name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } finally { setDl('idle'); }
  };

  return (
    <Modal title={book.title} subtitle={[book.author, book.year, pages ? t('books.pages', { n: pages }) : '', formatSize(book.file.size)].filter(Boolean).join(' · ')} onClose={onClose} size="xl">
      <div ref={fs.ref} className={`flex flex-col ${fs.isFs ? 'h-screen bg-[#0B0907] p-2' : 'p-3 sm:p-4'}`} data-book-reader>
        <div className={`mb-2 flex flex-wrap items-center gap-1.5 ${fs.isFs ? 'text-parchment' : ''}`}>
          <button className="btn-outline !px-2 !py-1.5" onClick={() => go(page - 1)} disabled={page <= 1} aria-label={t('common.prev')}><ChevronLeft size={16} /></button>
          <form onSubmit={(e) => { e.preventDefault(); go(Number(pageInput) || 1); }} className="flex items-center gap-1 text-sm">
            <input className="input !w-16 !py-1 text-center tnum" value={pageInput} onChange={(e) => setPageInput(e.target.value.replace(/\D/g, ''))} aria-label={t('books.goToPage')} data-page-input />
            <span className="tnum" data-book-page>/ {pages || '…'}</span>
          </form>
          <button className="btn-outline !px-2 !py-1.5" onClick={() => go(page + 1)} disabled={!pages || page >= pages} aria-label={t('common.next')}><ChevronRight size={16} /></button>
          <span className="mx-1 h-6 w-px bg-parchment-300" />
          <button className="btn-ghost !px-2 !py-1.5" onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))} aria-label={t('books.zoomOut')}><ZoomOut size={16} /></button>
          <span className="tnum w-12 text-center text-xs">{Math.round(zoom * 100)}%</span>
          <button className="btn-ghost !px-2 !py-1.5" onClick={() => setZoom((z) => Math.min(4, +(z + 0.25).toFixed(2)))} aria-label={t('books.zoomIn')}><ZoomIn size={16} /></button>
          <button className="btn-ghost !px-2 !py-1.5" onClick={() => { setFit((f) => (f === 'page' ? 'width' : 'page')); setZoom(1); }} title={t(fit === 'page' ? 'books.fitWidth' : 'books.fitPage')}>
            {fit === 'page' ? <MoveHorizontal size={16} /> : <StretchVertical size={16} />}<span className="hidden sm:inline">{t(fit === 'page' ? 'books.fitWidth' : 'books.fitPage')}</span>
          </button>
          <span className="flex-1" />
          <button className="btn-outline !py-1.5" onClick={download} disabled={dl === 'working'} data-book-download>{dl === 'working' ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}{t('files.download')}</button>
          <button className="btn-outline !py-1.5" onClick={fs.toggle}>{fs.isFs ? <Minimize2 size={16} /> : <Maximize2 size={16} />}<span className="hidden sm:inline">{t('common.fullscreen')}</span></button>
        </div>
        {err ? <FileProblem code={err} /> : (
          <div ref={stage} onContextMenu={(e) => e.preventDefault()} data-book-stage
            className={`relative flex justify-center overflow-auto rounded-xl bg-[#1A1612] p-1 ${fs.isFs ? 'flex-1' : 'max-h-[calc(100vh-200px)] min-h-[50vh]'}`}>
            {!doc && <div className="absolute inset-0 grid place-items-center"><Loader2 className="animate-spin text-bronze-light" size={36} aria-label={t('files.loading')} /></div>}
            <canvas ref={canvas} className={`m-auto select-none bg-white shadow-2xl transition-opacity ${busy ? 'opacity-85' : ''}`} data-rendered={!busy && doc ? page : undefined} role="img" aria-label={`${book.title} — ${page} / ${pages}`} />
          </div>
        )}
      </div>
    </Modal>
  );
}
