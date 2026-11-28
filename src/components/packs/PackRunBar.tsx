import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, FolderKanban, Minimize2, Maximize2, Play, Square } from 'lucide-react';
import { useI18n } from '@/i18n';
import { useStore } from '@/context/store';
import { useOverlayRoot } from '@/lib/useOverlayRoot';
import TypeIcon from '../TypeIcon';

/** Floating lesson-pack player: steps through the pack's materials in order. */
export default function PackRunBar() {
  const { t, tr } = useI18n();
  const { packRun, packs, resources, open, active, startPack, stopPack } = useStore();
  const root = useOverlayRoot();
  const [mini, setMini] = useState(false);
  const pack = packs.find((p) => p.id === packRun?.packId);
  const items = (pack?.items ?? []).map((id) => resources.find((r) => r.id === id)).filter(Boolean) as typeof resources;
  const index = Math.min(packRun?.index ?? 0, Math.max(0, items.length - 1));
  const current = items[index];

  // open the current step whenever it changes
  useEffect(() => { if (current) open(current); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [packRun?.packId, packRun?.index]);

  if (!pack || !packRun) return null;
  const go = (i: number) => startPack(pack.id, Math.max(0, Math.min(items.length - 1, i)));

  return createPortal(
    <div className="print-hide fixed bottom-3 left-3 z-[66] max-w-[calc(100vw-1.5rem)] animate-fade-in" role="region" aria-label={t('packs.player')}>
      <div className="overflow-hidden rounded-2xl border border-bronze/40 bg-navy text-parchment shadow-lift">
        <div className="flex items-center gap-2 px-3 py-2">
          <FolderKanban size={18} className="shrink-0 text-bronze-light" />
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-bronze-light">{t('packs.nowPlaying')}</p>
            <p className="max-w-[16rem] truncate font-display text-sm">{pack.title}</p>
          </div>
          <span className="tnum ml-1 rounded-md bg-white/10 px-2 py-0.5 text-xs font-bold">{items.length ? index + 1 : 0} / {items.length}</span>
          <button className="rounded-lg p-1.5 hover:bg-white/10 disabled:opacity-30" disabled={index === 0} onClick={() => go(index - 1)} aria-label={t('common.prev')} title={t('common.prev')}><ChevronLeft size={18} /></button>
          <button className="rounded-lg bg-bronze px-2.5 py-1.5 text-xs font-bold hover:bg-bronze-light disabled:opacity-30" disabled={index >= items.length - 1} onClick={() => go(index + 1)}>
            <span className="hidden sm:inline">{t('common.next')}</span><ChevronRight size={16} className="inline sm:hidden" />
          </button>
          <button className="rounded-lg p-1.5 hover:bg-white/10" onClick={() => setMini((v) => !v)} aria-label={mini ? t('packs.expand') : t('packs.collapse')} title={mini ? t('packs.expand') : t('packs.collapse')}>{mini ? <Maximize2 size={15} /> : <Minimize2 size={15} />}</button>
          <button className="rounded-lg p-1.5 text-red-200 hover:bg-white/10" onClick={stopPack} aria-label={t('packs.stop')} title={t('packs.stop')}><Square size={15} /></button>
        </div>
        {!mini && (
          <ol className="no-scrollbar flex max-w-[min(42rem,calc(100vw-1.5rem))] gap-1.5 overflow-x-auto border-t border-white/10 px-3 py-2">
            {items.map((r, i) => (
              <li key={r.id}>
                <button onClick={() => go(i)} title={tr(r.title)}
                  className={`flex max-w-[12rem] items-center gap-1.5 rounded-lg border px-2 py-1 text-xs transition ${i === index ? 'border-bronze-light bg-bronze/90 text-white' : 'border-white/15 text-parchment/80 hover:bg-white/10'}`}>
                  <span className="tnum font-bold">{i + 1}</span><TypeIcon type={r.type} size={13} /><span className="truncate">{t(`typeSingle.${r.type}`)}</span>
                </button>
              </li>
            ))}
            {current && !active && (
              <li><button onClick={() => open(current)} className="flex items-center gap-1 rounded-lg border border-emerald-300/50 px-2 py-1 text-xs text-emerald-200 hover:bg-white/10"><Play size={12} />{t('packs.reopen')}</button></li>
            )}
          </ol>
        )}
      </div>
    </div>,
    root,
  );
}
