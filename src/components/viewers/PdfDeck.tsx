import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { ChevronLeft, ChevronRight, Loader2, Maximize2, Minimize2 } from 'lucide-react';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import type { FileRef } from '@/data/types';
import { useI18n } from '@/i18n';
import { fileBytes } from '@/lib/files';
import { useFullscreen } from '../Modal';
import FileProblem from './FileProblem';
import Watermark from './Watermark';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
type Doc = Awaited<ReturnType<typeof pdfjs.getDocument>['promise']>;

/** how many slides on each side are rendered ahead, so turning a page is instant */
const AHEAD = 2;
const stop = (e: { preventDefault: () => void }) => e.preventDefault();

/**
 * A slide deck from a PDF — an uploaded PDF, or the PDF made from a PowerPoint file (exactly as designed:
 * pictures, backgrounds, fonts, layout). One slide at a time on a canvas, rendered at the screen's real pixel
 * density (sharp on Retina screens and projectors), neighbours rendered ahead. Arrows / PageUp / PageDown /
 * Space / Home / End, swipe on phones, tap the left or right edge, full screen with a "3 / 18" counter.
 * View only: no PDF toolbar, no file link, no image to save or drag.
 */
export default function PdfDeck({ file, title }: { file: FileRef; title: string }) {
  const { t } = useI18n();
  const [doc, setDoc] = useState<Doc | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [shown, setShown] = useState(0);
  const [ratio, setRatio] = useState(16 / 9);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const fs = useFullscreen<HTMLDivElement>();
  const [size, setSize] = useState({ w: 0, h: 0 });
  /** rendered slides for the current size: page → bitmap canvas */
  const cache = useRef(new Map<number, HTMLCanvasElement>());
  const cacheKey = useRef('');
  const jobs = useRef(new Map<number, Promise<HTMLCanvasElement | null>>());

  useEffect(() => {
    let live = true; let loaded: Doc | null = null;
    setDoc(null); setErr(null); setPage(1); setShown(0);
    cache.current.clear(); jobs.current.clear();
    fileBytes(file)
      .then((buf) => pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise)
      .then(async (d) => {
        loaded = d;
        if (!live) { void d.destroy(); return; }
        const v = (await d.getPage(1)).getViewport({ scale: 1 });
        setRatio(v.width / v.height);
        setDoc(d);
      })
      .catch((e: Error) => live && setErr(e?.message === 'denied' ? 'denied' : e?.message === 'missing' ? 'missing' : 'pdf'));
    return () => { live = false; void loaded?.destroy(); };
  }, [file.key]); // eslint-disable-line react-hooks/exhaustive-deps

  // follow the available space (window, modal or full screen)
  useEffect(() => {
    const el = stage.current; if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [doc, fs.isFs]);

  /** CSS size of the slide inside the stage (keeps the slide's own ratio, 16:9 for PowerPoint) */
  const fit = useCallback(() => {
    const w = Math.max(1, size.w), h = Math.max(1, size.h);
    return w / h > ratio ? { w: Math.floor(h * ratio), h: Math.floor(h) } : { w: Math.floor(w), h: Math.floor(w / ratio) };
  }, [size, ratio]);

  const render = useCallback((n: number): Promise<HTMLCanvasElement | null> => {
    if (!doc || n < 1 || n > doc.numPages || !size.w) return Promise.resolve(null);
    const hit = cache.current.get(n); if (hit) return Promise.resolve(hit);
    const running = jobs.current.get(n); if (running) return running;
    const key = cacheKey.current;
    const job = doc.getPage(n).then(async (p) => {
      const css = fit();
      const dpr = Math.min(Math.max(window.devicePixelRatio || 1, 1), 3);
      const base = p.getViewport({ scale: 1 });
      // never below 2× so text and pictures stay crisp on a projector or when the browser zooms
      const vp = p.getViewport({ scale: (css.w / base.width) * Math.max(dpr, 2) });
      const c = document.createElement('canvas');
      c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
      await p.render({ canvasContext: c.getContext('2d', { alpha: false })!, viewport: vp }).promise;
      if (cacheKey.current !== key) return null; // the size changed meanwhile
      cache.current.set(n, c);
      return c;
    }).catch(() => null).finally(() => jobs.current.delete(n));
    jobs.current.set(n, job);
    return job;
  }, [doc, size, fit]);

  // size changed: drop rendered slides
  useEffect(() => {
    const css = fit(); const k = `${css.w}x${css.h}`;
    if (k !== cacheKey.current) { cacheKey.current = k; cache.current.clear(); jobs.current.clear(); }
  }, [fit]);

  // show the current slide, then render the neighbours ahead
  useEffect(() => {
    if (!doc || !size.w) return;
    let live = true;
    void render(page).then((src) => {
      const c = canvas.current;
      if (!live || !src || !c) return;
      const css = fit();
      c.width = src.width; c.height = src.height;
      c.style.width = `${css.w}px`; c.style.height = `${css.h}px`;
      c.getContext('2d', { alpha: false })!.drawImage(src, 0, 0);
      setShown(page);
      for (let d = 1; d <= AHEAD; d++) { void render(page + d); void render(page - d); }
      // keep memory small: forget slides far away
      for (const k of [...cache.current.keys()]) if (Math.abs(k - page) > AHEAD + 2) cache.current.delete(k);
    });
    return () => { live = false; };
  }, [doc, page, size, render, fit]);

  const pages = doc?.numPages ?? 0;
  const go = useCallback((d: number) => setPage((x) => Math.min(Math.max(1, x + d), pages || 1)), [pages]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); go(1); }
      if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); go(-1); }
      if (e.key === 'Home') { e.preventDefault(); setPage(1); }
      if (e.key === 'End') { e.preventDefault(); setPage(pages || 1); }
      if (e.key === 'f' || e.key === 'F') fs.toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, pages, fs]);

  // swipe (phones / tablets); a tap on the left / right quarter turns the page too
  const swipe = useRef<{ x: number; y: number; id: number } | null>(null);
  const down = (e: RPointerEvent) => { swipe.current = { x: e.clientX, y: e.clientY, id: e.pointerId }; };
  const up = (e: RPointerEvent) => {
    const s = swipe.current; swipe.current = null;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) { go(dx < 0 ? 1 : -1); return; }
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) {
      const r = stage.current!.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width;
      if (x < 0.25) go(-1); else if (x > 0.75) go(1);
    }
  };

  if (err) return <FileProblem code={err} />;

  const counter = <span className="tnum font-crest" data-page={shown || undefined}>{page} / {pages || '…'}</span>;
  return (
    <div ref={fs.ref} className={`flex select-none flex-col ${fs.isFs ? 'h-screen bg-black' : ''}`} data-pdf-deck
      onContextMenu={stop} onDragStart={stop} style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none' }}>
      <div ref={stage} className={`relative flex touch-pan-y items-center justify-center overflow-hidden ${fs.isFs ? 'flex-1' : 'aspect-video max-h-[72vh] w-full rounded-xl bg-[#14110E]'}`}
        onPointerDown={down} onPointerUp={up} onPointerCancel={() => { swipe.current = null; }} data-slide-stage>
        <Watermark dark />
        {(!doc || !shown) && <Loader2 className="absolute animate-spin text-bronze-light" size={36} aria-label={t('files.loading')} />}
        <canvas ref={canvas} draggable={false} data-rendered={shown || undefined} role="img" aria-label={`${title} — ${page} / ${pages}`}
          className={`pointer-events-none block bg-white shadow-2xl transition-opacity duration-150 ${shown ? 'opacity-100' : 'opacity-0'}`} />
        {doc && (
          <span className={`pointer-events-none absolute bottom-2 right-2 z-10 rounded-lg bg-black/55 px-2.5 py-1 text-white backdrop-blur-sm ${fs.isFs ? 'text-lg' : 'text-xs sm:text-sm'}`} data-slide-counter>{counter}</span>
        )}
        {fs.isFs && doc && (
          <>
            <button className="absolute left-3 top-1/2 z-10 grid h-14 w-14 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white opacity-40 transition hover:bg-white/20 hover:opacity-100 disabled:hidden" onClick={() => go(-1)} disabled={page <= 1} aria-label={t('common.prev')}><ChevronLeft size={30} /></button>
            <button className="absolute right-3 top-1/2 z-10 grid h-14 w-14 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white opacity-40 transition hover:bg-white/20 hover:opacity-100 disabled:hidden" onClick={() => go(1)} disabled={page >= pages} aria-label={t('common.next')}><ChevronRight size={30} /></button>
            <button className="absolute right-3 top-3 z-10 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white opacity-50 transition hover:bg-white/20 hover:opacity-100" onClick={fs.toggle} aria-label={t('common.fullscreen')}><Minimize2 size={20} /></button>
          </>
        )}
      </div>
      {!fs.isFs && (
        <div className="mt-3 flex items-center justify-between gap-2">
          <button className="btn-outline !px-3 sm:!px-4" onClick={() => go(-1)} disabled={page <= 1} data-slide-prev><ChevronLeft size={16} /><span className="hidden sm:inline">{t('common.prev')}</span></button>
          <span className="text-sm text-navy-700">{t('slides.slide')} {counter}</span>
          <div className="flex items-center gap-2">
            <button className="btn-gold !px-3 sm:!px-4" onClick={fs.toggle} data-slide-fullscreen><Maximize2 size={16} /><span className="hidden sm:inline">{t('common.fullscreen')}</span></button>
            <button className="btn-outline !px-3 sm:!px-4" onClick={() => go(1)} disabled={page >= pages} data-slide-next><span className="hidden sm:inline">{t('common.next')}</span><ChevronRight size={16} /></button>
          </div>
        </div>
      )}
    </div>
  );
}
