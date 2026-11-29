import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { BookOpenCheck, ChevronDown } from 'lucide-react';
import { useI18n } from '@/i18n';
import type { GameMeta } from '@/data/gameMeta';
import { CATEGORY_LABEL } from '@/data/gameMeta';
import { ArenaProvider, useArena } from './arena';
import ArenaPanel from './ArenaPanel';
import { GameIcon } from './icons';

const editable = (el: EventTarget | null) => {
  const n = el as HTMLElement | null;
  return !!n && (n.tagName === 'INPUT' || n.tagName === 'TEXTAREA' || n.tagName === 'SELECT' || n.isContentEditable);
};

/**
 * Unified frame of every game: short rules, the "2 Guruh Bahsi va Taymer" panel and a
 * projector (full screen) mode that shows only the game field, both scores and a big timer.
 */
export default function GameShell({ meta, children }: { meta: GameMeta; children: ReactNode }) {
  return (
    <ArenaProvider timer={meta.timer}>
      <Shell meta={meta}>{children}</Shell>
    </ArenaProvider>
  );
}

function Shell({ meta, children }: { meta: GameMeta; children: ReactNode }) {
  const { t, tr } = useI18n();
  const arena = useArena();
  const ref = useRef<HTMLDivElement>(null);
  const [projector, setProjector] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(true);

  const toggleProjector = useCallback(() => {
    if (projector) {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      setProjector(false);
    } else {
      setProjector(true);
      const el = ref.current;
      if (el?.requestFullscreen) void el.requestFullscreen().catch(() => { /* CSS fallback stays on */ });
    }
  }, [projector]);

  // leaving browser full screen (Esc / F11) also leaves projector mode
  useEffect(() => {
    const on = () => { if (!document.fullscreenElement) setProjector(false); };
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);

  // Space = start/pause the timer; Esc leaves the CSS projector fallback without closing the game
  const toggleRef = useRef(arena.toggle); toggleRef.current = arena.toggle;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' && !editable(e.target) && !e.repeat) {
        // ignore when another dialog (e.g. the class draw) is on top of the game
        const dialogs = document.querySelectorAll('[role=dialog]');
        if (dialogs.length && !dialogs[dialogs.length - 1].contains(ref.current)) return;
        e.preventDefault();
        (document.activeElement as HTMLElement | null)?.blur?.();
        toggleRef.current();
      }
      if (e.key === 'Escape' && projector && !document.fullscreenElement) { e.stopPropagation(); setProjector(false); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [projector]);

  return (
    <div ref={ref} data-game-shell={meta.kind} data-projector={projector || undefined}
      className={projector ? 'fixed inset-0 z-[90] overflow-auto bg-parchment p-3 sm:p-6' : ''}>
      {!projector && (
        <div className="mb-3 rounded-xl border border-parchment-300 bg-parchment-50">
          <button className="flex w-full items-center gap-3 px-3 py-2 text-left" onClick={() => setRulesOpen((v) => !v)} aria-expanded={rulesOpen}>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-navy text-bronze-light"><GameIcon kind={meta.kind} size={18} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-bronze-dark">{tr(CATEGORY_LABEL[meta.cat])}</span>
              <span className="block truncate font-display text-lg font-semibold text-navy">{tr(meta.title)}</span>
            </span>
            <span className="hidden items-center gap-1 text-xs font-semibold text-navy-500 sm:flex"><BookOpenCheck size={15} />{t('arena.rules')}</span>
            <ChevronDown size={16} className={`text-navy-500 transition ${rulesOpen ? 'rotate-180' : ''}`} />
          </button>
          {rulesOpen && <p className="border-t border-parchment-300 px-3 py-2 text-[15px] leading-relaxed text-ink" data-rules>{tr(meta.rules)}</p>}
        </div>
      )}
      <ArenaPanel projector={projector} onProjector={toggleProjector} />
      <div className={`mt-4 ${projector ? 'mx-auto max-w-6xl text-lg' : ''}`}>{children}</div>
    </div>
  );
}
