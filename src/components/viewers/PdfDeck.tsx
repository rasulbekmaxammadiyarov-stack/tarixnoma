import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Loader2, Maximize2, Minimize2 } from 'lucide-react';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import type { FileRef } from '@/data/types';
import { useI18n } from '@/i18n';
import { useAuth } from '@/auth/AuthContext';
import { fileBytes, useFileUrl } from '@/lib/files';
import { useFullscreen } from '../Modal';
import FileProblem from './FileProblem';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
type Doc = Awaited<ReturnType<typeof pdfjs.getDocument>['promise']>;

/**
 * Uploaded PDF shown as a slide deck: one page at a time on a canvas (crisp at any size and in
 * full screen), arrows / keys to turn pages. No browser PDF toolbar, so no download for viewers.
 */
export default function PdfDeck({ file, title }: { file: FileRef; title: string }) {
  const { t } = useI18n();
  const { canSave } = useAuth();
  const [doc, setDoc] = useState<Doc | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [rendering, setRendering] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const fs = useFullscreen<HTMLDivElement>();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const dl = useFileUrl(canSave ? file : null);

  useEffect(() => {
    let live = true; let loaded: Doc | null = null;
    setDoc(null); setErr(null); setPage(1);
    fileBytes(file)
      .then((buf) => pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise)
      .then((d) => { loaded = d; if (live) setDoc(d); else void d.destroy(); })
      .catch((e: Error) => live && setErr(e?.message === 'denied' ? 'denied' : e?.message === 'missing' ? 'missing' : 'pdf'));
    return () => { live = false; void loaded?.destroy(); };
  }, [file.key]); // eslint-disable-line react-hooks/exhaustive-deps

  // follow the available space (window, modal or full screen)
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [doc]);

  useEffect(() => {
    if (!doc || !canvas.current || !size.w) return;
    let cancelled = false; let task: { cancel: () => void; promise: Promise<unknown> } | null = null;
    setRendering(true);
    void doc.getPage(page).then((p) => {
      if (cancelled) return;
      const base = p.getViewport({ scale: 1 });
      // in the modal: up to ~70% of the window height; in full screen: the whole stage
      const maxH = fs.isFs ? size.h : window.innerHeight * 0.7;
      const scale = Math.min(size.w / base.width, maxH / base.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const vp = p.getViewport({ scale: scale * dpr });
      const c = canvas.current!;
      c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
      c.style.width = `${Math.floor(vp.width / dpr)}px`; c.style.height = `${Math.floor(vp.height / dpr)}px`;
      task = p.render({ canvasContext: c.getContext('2d')!, viewport: vp });
      task.promise.then(() => !cancelled && setRendering(false)).catch(() => {});
    });
    return () => { cancelled = true; task?.cancel(); };
  }, [doc, page, size, fs.isFs]);

  const pages = doc?.numPages ?? 0;
  const go = useCallback((d: number) => setPage((x) => Math.min(Math.max(1, x + d), pages || 1)), [pages]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); go(1); }
      if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); go(-1); }
      if (e.key === 'Home') setPage(1);
      if (e.key === 'End') setPage(pages || 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, pages]);

  if (err) return <FileProblem code={err} />;

  return (
    <div ref={fs.ref} className={`flex flex-col ${fs.isFs ? 'h-screen bg-[#0B0907] p-3' : ''}`} data-pdf-deck>
      <div ref={box} className={`relative flex items-center justify-center overflow-hidden rounded-xl bg-[#1A1612] ${fs.isFs ? 'flex-1' : 'min-h-[40vh]'}`}
        onContextMenu={(e) => e.preventDefault()}>
        {!doc && <Loader2 className="animate-spin text-bronze-light" size={36} aria-label={t('files.loading')} />}
        <canvas ref={canvas} data-rendered={!rendering && doc ? page : undefined} className={`max-w-full select-none shadow-2xl transition-opacity ${rendering ? 'opacity-80' : 'opacity-100'}`} aria-label={`${title} — ${page} / ${pages}`} role="img" />
        {doc && (
          <>
            <button className="absolute inset-y-0 left-0 w-1/4 cursor-w-resize" onClick={() => go(-1)} aria-label={t('common.prev')} />
            <button className="absolute inset-y-0 right-0 w-1/4 cursor-e-resize" onClick={() => go(1)} aria-label={t('common.next')} />
          </>
        )}
      </div>
      <div className={`mt-3 flex flex-wrap items-center justify-between gap-2 ${fs.isFs ? 'text-parchment' : ''}`}>
        <button className="btn-outline" onClick={() => go(-1)} disabled={page <= 1}><ChevronLeft size={16} />{t('common.prev')}</button>
        <span className="tnum font-crest text-sm" data-page>{t('files.page')} {page} / {pages || '…'}</span>
        <div className="flex items-center gap-2">
          {canSave && dl.url && <a className="btn-ghost" href={dl.url} download={file.name}><Download size={16} />{t('files.download')}</a>}
          <button className="btn-outline" onClick={fs.toggle} aria-label={t('common.fullscreen')}>{fs.isFs ? <Minimize2 size={16} /> : <Maximize2 size={16} />}{t('common.fullscreen')}</button>
          <button className="btn-outline" onClick={() => go(1)} disabled={page >= pages}>{t('common.next')}<ChevronRight size={16} /></button>
        </div>
      </div>
    </div>
  );
}
