import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/auth/AuthContext';
import { ChevronLeft, ChevronRight, ExternalLink, Grid3x3, Maximize2, Minimize2, Play, Printer, X } from 'lucide-react';
import type { Resource } from '@/data/types';
import { useI18n } from '@/i18n';
import { openPrint, slidesHtml } from '@/lib/export';
import Modal, { useFullscreen } from '../Modal';
import ResourceActions from '../ResourceActions';

type Slide = NonNullable<Resource['slides']>[number];

function SlideFace({ s, i, total, big = false, thumb = false }: { s: Slide; i: number; total: number; big?: boolean; thumb?: boolean }) {
  const { tr } = useI18n();
  const isTitle = i === 0;
  return (
    <div className={`relative flex aspect-video w-full flex-col overflow-hidden rounded-lg ${isTitle ? 'bg-navy text-parchment' : 'bg-parchment-50 text-ink'} ${big ? 'p-[5%]' : 'p-[6%]'}`}
      style={{ containerType: 'inline-size' }}>
      {!thumb && <div className={`${isTitle ? 'meander-light' : 'meander'} absolute inset-x-0 top-[3%] opacity-70`} />}
      {!thumb && <div className={`${isTitle ? 'meander-light' : 'meander'} absolute inset-x-0 bottom-[3%] rotate-180 opacity-70`} />}
      {thumb && <div className="absolute inset-x-0 top-0 h-[4%] bg-bronze/70" />}
      <div className={`flex flex-1 flex-col ${isTitle ? 'items-center justify-center text-center' : 'justify-center'}`}>
        {isTitle && <p className="font-crest font-bold uppercase tracking-[0.3em] text-bronze-light" style={{ fontSize: '2.2cqw' }}>TarixNoma</p>}
        <h3 className={`font-display font-semibold leading-tight ${isTitle ? 'text-parchment' : 'text-navy'}`} style={{ fontSize: isTitle ? '5.4cqw' : '4.2cqw' }}>{tr(s.title)}</h3>
        {!isTitle && <div className="my-[2%] h-[3px] w-[12%] rounded bg-bronze" />}
        <ul className={`${isTitle ? 'mt-[3%] text-parchment/80' : 'space-y-[1.2%]'}`} style={{ fontSize: isTitle ? '2.6cqw' : '2.5cqw' }}>
          {s.bullets.map((b, j) => (
            <li key={j} className={isTitle ? '' : 'flex gap-[1.5%]'}>
              {!isTitle && <span className="mt-[0.9cqw] h-[1cqw] w-[1cqw] shrink-0 rotate-45 bg-bronze" />}
              <span>{tr(b)}</span>
            </li>
          ))}
        </ul>
      </div>
      <span className={`absolute bottom-[6%] right-[4%] font-crest ${isTitle ? 'text-parchment/50' : 'text-bronze'}`} style={{ fontSize: '1.6cqw' }}>{i + 1} / {total}</span>
    </div>
  );
}

export default function SlidesViewer({ r, onClose }: { r: Resource; onClose: () => void }) {
  const { t, tr, lang } = useI18n();
  const slides = r.slides ?? [];
  const { canSave } = useAuth();
  const [cur, setCur] = useState(0);
  const [presenting, setPresenting] = useState(false);
  const fs = useFullscreen<HTMLDivElement>();
  const go = useCallback((d: number) => setCur((c) => Math.min(slides.length - 1, Math.max(0, c + d))), [slides.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); go(1); }
      if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); go(-1); }
      if (e.key === 'Escape' && presenting && !document.fullscreenElement) setPresenting(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, presenting]);

  const startPresenting = async () => {
    setPresenting(true);
    setTimeout(() => { if (!document.fullscreenElement) fs.toggle(); }, 30);
  };

  if (presenting) {
    return (
      <div ref={fs.ref} className="fixed inset-0 z-[60] flex flex-col bg-navy-900">
        <div className="flex flex-1 items-center justify-center p-2 sm:p-6" onClick={() => go(1)}>
          <div className="w-full max-w-[min(100%,calc((100vh-90px)*16/9))]"><SlideFace s={slides[cur]} i={cur} total={slides.length} big /></div>
        </div>
        <div className="flex items-center justify-between gap-2 px-4 pb-3 text-parchment">
          <button className="rounded-lg p-2 hover:bg-white/10" onClick={() => go(-1)} aria-label={t('common.prev')}><ChevronLeft /></button>
          <div className="flex items-center gap-1.5">
            {slides.map((_, i) => <button key={i} onClick={() => setCur(i)} className={`h-2 rounded-full transition-all ${i === cur ? 'w-6 bg-bronze-light' : 'w-2 bg-white/30'}`} aria-label={`${t('slides.slide')} ${i + 1}`} />)}
          </div>
          <div className="flex items-center gap-1">
            <button className="rounded-lg p-2 hover:bg-white/10" onClick={() => go(1)} aria-label={t('common.next')}><ChevronRight /></button>
            <button className="rounded-lg p-2 hover:bg-white/10" onClick={fs.toggle} aria-label={t('common.fullscreen')}>{fs.isFs ? <Minimize2 size={18} /> : <Maximize2 size={18} />}</button>
            <button className="rounded-lg p-2 hover:bg-white/10" onClick={async () => { if (document.fullscreenElement) await document.exitFullscreen(); setPresenting(false); }} aria-label={t('common.close')}><X size={18} /></button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Modal title={tr(r.title)} subtitle={`${t('grade.label', { n: r.grade })} · ${t('common.slidesCount', { n: slides.length })}`} onClose={onClose} size="xl" actions={<ResourceActions r={r} />}>
      <div className="sticky top-0 z-10 flex flex-wrap gap-2 border-b border-parchment-300 bg-parchment-100/95 px-4 py-2.5 backdrop-blur sm:px-6">
        {slides.length > 0 && <button className="btn-gold" onClick={startPresenting}><Play size={16} />{t('slides.present')}</button>}
        {canSave && slides.length > 0 && <button className="btn-outline" onClick={() => openPrint(slidesHtml(r, tr, lang))}><Printer size={16} />{t('slides.printDeck')}</button>}
        {r.url && <a className="btn-outline" href={r.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} />{t('common.open')}</a>}
      </div>
      {slides.length === 0 ? (
        <div className="p-8 text-center text-navy-500">{tr(r.description)}</div>
      ) : (
        <div className="grid gap-4 p-4 sm:p-6 lg:grid-cols-[1fr_220px]">
          <div>
            <div className="overflow-hidden rounded-lg border border-parchment-300 shadow-card"><SlideFace s={slides[cur]} i={cur} total={slides.length} /></div>
            <div className="mt-3 flex items-center justify-between">
              <button className="btn-outline" onClick={() => go(-1)} disabled={cur === 0}><ChevronLeft size={16} />{t('common.prev')}</button>
              <span className="font-crest text-sm text-navy-500">{t('slides.slide')} {cur + 1} / {slides.length}</span>
              <button className="btn-outline" onClick={() => go(1)} disabled={cur === slides.length - 1}>{t('common.next')}<ChevronRight size={16} /></button>
            </div>
          </div>
          <div>
            <p className="label flex items-center gap-1.5"><Grid3x3 size={14} />{t('slides.thumbnails')}</p>
            <div className="scrollbar-thin grid max-h-[60vh] grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4 lg:grid-cols-2">
              {slides.map((s, i) => (
                <button key={i} onClick={() => setCur(i)} className={`overflow-hidden rounded-md border-2 transition ${i === cur ? 'border-bronze' : 'border-transparent opacity-80 hover:opacity-100'}`} aria-label={`${t('slides.slide')} ${i + 1}`}>
                  <div className="pointer-events-none"><SlideFace thumb s={s} i={i} total={slides.length} /></div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
