import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useProtectedView } from '@/lib/security';
import { ChevronLeft, ChevronRight, Download, Loader2, Maximize2, Minimize2, MouseIcon, MoveHorizontal, StretchVertical, ZoomIn, ZoomOut } from 'lucide-react';
import type { BookEntry } from '@/data/types';
import { useI18n } from '@/i18n';
import { downloadBook } from '@/lib/bookFiles';
import type { PdfDoc } from '@/lib/pdfRange';
import { openBook } from '@/lib/bookDoc';
import { formatSize } from '@/lib/files';
import Modal, { useFullscreen } from '../Modal';
import FileProblem from '../viewers/FileProblem';
import BookOpening from './BookOpening';

const GAP = 12;
/** pages drawn on each side of the visible ones (the rest are empty placeholders of the same size) */
const AROUND = 2;

/**
 * In-site book reader: all pages in one continuous vertical strip — mouse wheel, touch scrolling, swipe left /
 * right, arrow / Page keys, the page box and the prev / next buttons all move through it. Only the pages on screen
 * and AROUND pages on each side exist as canvases (virtualised), and pages load by byte ranges, so a 300 MB
 * textbook opens straight on any page. No text layer (no copying), no browser PDF toolbar (no print),
 * right-click blocked. Everyone who may open a textbook can save it.
 */
export default function BookReader({ book, onClose, initialPage, label }: { book: BookEntry; onClose: () => void; initialPage?: number; label?: number }) {
  const { t } = useI18n();
  useProtectedView();
  const [doc, setDoc] = useState<PdfDoc | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [ratio, setRatio] = useState(0); // page height / width (from page 1)
  const [fit, setFit] = useState<'width' | 'page'>('page');
  const [zoom, setZoom] = useState(1);
  const [page, setPage] = useState(Math.max(1, Math.floor(initialPage ?? 1)));
  const [pageInput, setPageInput] = useState(String(page));
  const [view, setView] = useState({ top: 0, h: 0, w: 0 });
  const [dl, setDl] = useState<'idle' | 'working'>('idle');
  const stage = useRef<HTMLDivElement>(null);
  const fs = useFullscreen<HTMLDivElement>();
  const pageRef = useRef(page); pageRef.current = page;
  const typing = useRef(false);
  const target = useRef<number | null>(Math.max(1, Math.floor(initialPage ?? 1)));

  // the book stays open after the reader closes (lib/bookDoc), so the next page jump needs no new download.
  // The page size comes from the asked page itself — page 1 is not fetched just to measure it.
  useEffect(() => {
    let live = true;
    openBook(book)
      .then(async (d) => {
        const want = Math.min(Math.max(1, target.current ?? 1), d.numPages);
        const v = (await d.getPage(want)).getViewport({ scale: 1 });
        if (live) { setRatio(v.height / v.width); setDoc(d); }
      })
      .catch((e: Error) => live && setErr(e?.message === 'denied' || e?.message === 'missing' ? e.message : 'pdf'));
    return () => { live = false; };
  }, [book.id, book.file.parts.join('|')]); // eslint-disable-line react-hooks/exhaustive-deps

  const pages = doc?.numPages ?? book.file.pages ?? 0;

  // page size: fit the width, or the whole page in the visible height; then the zoom
  const availW = Math.max(200, view.w - 16);
  const availH = Math.max(240, view.h - 16);
  const fitW = !ratio ? 0 : fit === 'width' ? availW : Math.min(availW, availH / ratio);
  const pw = Math.floor(fitW * zoom);
  const ph = Math.floor(pw * ratio);
  const slot = ph > 0 ? ph + GAP : 0; // 0 until the page size is known

  const measure = useCallback(() => {
    const el = stage.current; if (!el) return;
    setView({ top: el.scrollTop, h: el.clientHeight, w: el.clientWidth });
  }, []);
  useEffect(() => {
    const el = stage.current; if (!el) return;
    measure();
    const ro = new ResizeObserver(measure); ro.observe(el);
    return () => ro.disconnect();
  }, [doc, fs.isFs, measure]);

  // scroll position → current page (the page under the middle of the view), live
  const onScroll = useCallback(() => {
    const el = stage.current; if (!el || !slot) return;
    setView((v) => (v.top === el.scrollTop ? v : { ...v, top: el.scrollTop }));
    if (target.current != null) return; // a jump is on its way
    const n = Math.min(Math.max(1, Math.floor((el.scrollTop + el.clientHeight / 2) / slot) + 1), pages || 1);
    if (n !== pageRef.current) { setPage(n); if (!typing.current) setPageInput(String(n)); }
  }, [slot, pages]);

  const scrollToPage = useCallback((n: number, smooth: boolean) => {
    const el = stage.current; if (!el || !slot) return;
    const top = (n - 1) * slot;
    // a smooth scroll across many pages would draw every page on the way — far jumps are instant
    el.scrollTo({ top, behavior: smooth && Math.abs(top - el.scrollTop) < slot * 3 ? 'smooth' : 'auto' });
  }, [slot]);

  const go = useCallback((p: number, smooth = true) => {
    const n = Math.min(Math.max(1, Math.round(p)), pages || 1);
    setPage(n); setPageInput(String(n));
    target.current = n;
    scrollToPage(n, smooth);
    window.setTimeout(() => { if (target.current === n) target.current = null; }, smooth ? 450 : 60);
  }, [pages, scrollToPage]);

  // first layout (and a topic's page): straight to the asked page
  useLayoutEffect(() => {
    if (!doc || !slot || target.current == null) return;
    const n = Math.min(target.current, doc.numPages);
    setPage(n); setPageInput(String(n));
    stage.current!.scrollTop = (n - 1) * slot;
    const id = window.setTimeout(() => { target.current = null; }, 60);
    return () => window.clearTimeout(id);
  }, [doc, slot > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  // zoom / fit / full screen change the page size: stay on the same page
  const prevSlot = useRef(slot);
  useLayoutEffect(() => {
    const el = stage.current;
    if (el && prevSlot.current && slot && prevSlot.current !== slot) {
      const frac = el.scrollTop / prevSlot.current;
      el.scrollTop = frac * slot;
    }
    prevSlot.current = slot;
  }, [slot]);

  // keys: ↓ → PageDown next page, ↑ ← PageUp previous, Home / End
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || !doc) return;
      const next = ['ArrowDown', 'ArrowRight', 'PageDown'].includes(e.key) || (e.key === ' ' && !e.shiftKey);
      const prev = ['ArrowUp', 'ArrowLeft', 'PageUp'].includes(e.key) || (e.key === ' ' && e.shiftKey);
      if (next) { e.preventDefault(); go(pageRef.current + 1); }
      else if (prev) { e.preventDefault(); go(pageRef.current - 1); }
      else if (e.key === 'Home') { e.preventDefault(); go(1, false); }
      else if (e.key === 'End') { e.preventDefault(); go(pages, false); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, pages, doc]);

  // phones / tablets: a sideways swipe turns the page (vertical moves are ordinary scrolling)
  const touch = useRef<{ x: number; y: number; t: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => { touch.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() } : null; };
  const onTouchEnd = (e: React.TouchEvent) => {
    const s = touch.current; touch.current = null; const el = stage.current;
    if (!s || !el || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - s.x, dy = e.changedTouches[0].clientY - s.y;
    // a zoomed page that is wider than the screen pans sideways instead
    if (el.scrollWidth > el.clientWidth + 2 || Date.now() - s.t > 700) return;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(pageRef.current + (dx < 0 ? 1 : -1));
  };

  const download = async () => {
    setDl('working');
    try { await downloadBook(book.file); } finally { setDl('idle'); }
  };

  // virtual window: pages on screen + AROUND on each side
  const first = slot ? Math.max(1, Math.floor(view.top / slot) + 1 - AROUND) : 1;
  const last = slot ? Math.min(pages, Math.floor((view.top + view.h) / slot) + 1 + AROUND) : 0;
  const shown: number[] = [];
  for (let n = first; n <= last; n++) shown.push(n);

  return (
    <Modal title={book.title} subtitle={[book.author, book.year, pages ? t('books.pages', { n: pages }) : '', formatSize(book.file.size)].filter(Boolean).join(' · ')} onClose={onClose} size="xl">
      <div ref={fs.ref} className={`flex flex-col ${fs.isFs ? 'h-screen bg-[#0B0907] p-2' : 'p-3 sm:p-4'}`} data-book-reader data-current-page={page}>
        <div className={`mb-2 flex flex-wrap items-center gap-1.5 ${fs.isFs ? 'text-parchment' : ''}`}>
          <button className="btn-outline !px-2 !py-1.5" onClick={() => go(page - 1)} disabled={page <= 1} aria-label={t('common.prev')}><ChevronLeft size={16} /></button>
          <form onSubmit={(e) => { e.preventDefault(); typing.current = false; go(Number(pageInput) || 1, false); }} className="flex items-center gap-1 text-sm">
            <input className="input !w-16 !py-1 text-center tnum" inputMode="numeric" value={pageInput}
              onFocus={() => { typing.current = true; }} onBlur={() => { typing.current = false; setPageInput(String(pageRef.current)); }}
              onChange={(e) => setPageInput(e.target.value.replace(/\D/g, '').slice(0, 5))} aria-label={t('books.goToPage')} data-page-input />
            <span className="tnum" data-book-page>/ {pages || '…'}</span>
          </form>
          <button className="btn-outline !px-2 !py-1.5" onClick={() => go(page + 1)} disabled={!pages || page >= pages} aria-label={t('common.next')}><ChevronRight size={16} /></button>
          <span className="mx-1 h-6 w-px bg-parchment-300" />
          <button className="btn-ghost !px-2 !py-1.5" onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))} aria-label={t('books.zoomOut')}><ZoomOut size={16} /></button>
          <span className="tnum w-12 text-center text-xs" data-zoom>{Math.round(zoom * 100)}%</span>
          <button className="btn-ghost !px-2 !py-1.5" onClick={() => setZoom((z) => Math.min(4, +(z + 0.25).toFixed(2)))} aria-label={t('books.zoomIn')}><ZoomIn size={16} /></button>
          <button className="btn-ghost !px-2 !py-1.5" onClick={() => { setFit((f) => (f === 'page' ? 'width' : 'page')); setZoom(1); }} title={t(fit === 'page' ? 'books.fitWidth' : 'books.fitPage')}>
            {fit === 'page' ? <MoveHorizontal size={16} /> : <StretchVertical size={16} />}<span className="hidden sm:inline">{t(fit === 'page' ? 'books.fitWidth' : 'books.fitPage')}</span>
          </button>
          <span className="flex-1" />
          <button className="btn-outline !py-1.5" onClick={download} disabled={dl === 'working'} data-book-download>{dl === 'working' ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}{t('common.download')}</button>
          <button className="btn-outline !py-1.5" onClick={fs.toggle}>{fs.isFs ? <Minimize2 size={16} /> : <Maximize2 size={16} />}<span className="hidden sm:inline">{t('common.fullscreen')}</span></button>
        </div>
        {!fs.isFs && !err && <p className="mb-2 hidden items-center gap-1.5 text-xs text-navy-500 sm:flex"><MouseIcon size={13} />{t('books.scrollHint')}</p>}
        {err ? <FileProblem code={err} /> : (
          <div ref={stage} onScroll={onScroll} onContextMenu={(e) => e.preventDefault()} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} data-book-stage tabIndex={0}
            className={`relative overflow-auto overscroll-contain rounded-xl bg-[#1A1612] outline-none ${fs.isFs ? 'flex-1' : 'h-[calc(100vh-230px)] min-h-[50vh]'}`}>
            {!doc || !slot ? <BookOpening n={label ?? page} /> : (
              <div className="relative mx-auto" style={{ height: pages * slot - GAP + 16, width: pw + 16 }} data-book-strip>
                {shown.map((n) => (
                  <PageView key={n} doc={doc} n={n} w={pw} h={ph} top={8 + (n - 1) * slot} delay={40 + Math.abs(n - page) * 140} label={`${book.title} — ${t('books.openedAt', { n })} / ${pages}`} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}

/** one page: drawn when it comes near the view, dropped when it leaves (only ~7 canvases exist at a time) */
const PageView = memo(function PageView({ doc, n, w, h, top, delay, label }: { doc: PdfDoc; n: number; w: number; h: number; top: number; delay: number; label: string }) {
  const wait = useRef(delay); // the page in view draws first, its neighbours a moment later
  const canvas = useRef<HTMLCanvasElement>(null);
  const [done, setDone] = useState(false);
  useEffect(() => {
    let cancelled = false; let task: { cancel: () => void; promise: Promise<unknown> } | null = null;
    setDone(false);
    // a short delay: pages flying past during a fast scroll are not drawn at all
    const timer = window.setTimeout(() => {
      void doc.getPage(n).then((p) => {
        if (cancelled || !canvas.current) return;
        const base = p.getViewport({ scale: 1 });
        const scale = Math.min(w / base.width, h / base.height); // pages of another size fit in the slot
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const vp = p.getViewport({ scale: scale * dpr });
        const c = canvas.current;
        c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
        c.style.width = `${Math.floor(vp.width / dpr)}px`; c.style.height = `${Math.floor(vp.height / dpr)}px`;
        task = p.render({ canvasContext: c.getContext('2d')!, viewport: vp });
        task.promise.then(() => { if (!cancelled) setDone(true); }).catch(() => {});
      }).catch(() => {});
    }, wait.current);
    return () => {
      cancelled = true; window.clearTimeout(timer); task?.cancel();
      const c = canvas.current; if (c) { c.width = 0; c.height = 0; } // free the memory at once
    };
  }, [doc, n, w, h]);
  return (
    <div className="absolute left-2 right-2 flex justify-center" style={{ top, height: h }} data-page-slot={n}>
      <div className="relative grid place-items-center bg-white shadow-2xl" style={{ width: w, height: h }}>
        {!done && <Loader2 className="absolute animate-spin text-bronze" size={28} />}
        <canvas ref={canvas} className="select-none" data-rendered={done ? n : undefined} role="img" aria-label={label} />
      </div>
    </div>
  );
});

