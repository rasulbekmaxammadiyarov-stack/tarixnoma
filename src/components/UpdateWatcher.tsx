import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, RefreshCw, Sparkles, X } from 'lucide-react';
import { useI18n } from '@/i18n';
import { useProtectedCount } from '@/lib/security';
import { CURRENT_BUILD, fetchLatestBuild, isBusy, mayAutoReload, reloadTo } from '@/lib/appVersion';

const CHECK_EVERY = 4 * 60_000;
const RECHECK_GAP = 20_000;

/**
 * Keeps every open tab on the latest deploy without Ctrl+F5. Checks version.json when the app opens,
 * when the tab comes back to the front and every 4 minutes. A new version reloads by itself on ordinary
 * pages (after a short notice); while a game, test, book, form or full screen is open it only shows a
 * small "new version — update" bar and reloads once that is closed.
 */
export default function UpdateWatcher() {
  const { t } = useI18n();
  const views = useProtectedCount();
  const viewsRef = useRef(views); viewsRef.current = views;
  const [latest, setLatest] = useState<string | null>(null);
  const [phase, setPhase] = useState<'banner' | 'reloading' | null>(null);
  const [hidden, setHidden] = useState(false);
  const lastCheck = useRef(0);

  const check = useCallback(async (force = false) => {
    if (!force && Date.now() - lastCheck.current < RECHECK_GAP) return;
    lastCheck.current = Date.now();
    const b = await fetchLatestBuild();
    if (b && b !== CURRENT_BUILD) setLatest(b);
  }, []);

  useEffect(() => {
    const first = window.setTimeout(() => void check(true), 1500);
    const iv = window.setInterval(() => void check(true), CHECK_EVERY);
    const onFront = () => { if (document.visibilityState === 'visible') void check(); };
    document.addEventListener('visibilitychange', onFront);
    window.addEventListener('focus', onFront);
    window.addEventListener('online', onFront);
    return () => {
      window.clearTimeout(first); window.clearInterval(iv);
      document.removeEventListener('visibilitychange', onFront);
      window.removeEventListener('focus', onFront);
      window.removeEventListener('online', onFront);
    };
  }, [check]);

  // a newer version is waiting: reload now if nothing would be interrupted, otherwise wait for a quiet moment
  useEffect(() => {
    if (!latest || phase === 'reloading') return;
    const decide = () => {
      if (!mayAutoReload(latest) || isBusy(viewsRef.current)) { setPhase('banner'); return false; }
      setPhase('reloading');
      return true;
    };
    if (decide()) return;
    // automatic reload already tried twice for this version (e.g. a stale proxy): only the button remains
    if (!mayAutoReload(latest)) return;
    const iv = window.setInterval(() => { if (decide()) window.clearInterval(iv); }, 2000);
    return () => window.clearInterval(iv);
  }, [latest, phase]);

  // short notice, then load the new version
  useEffect(() => {
    if (phase !== 'reloading' || !latest) return;
    const timer = window.setTimeout(() => void reloadTo(latest), 1500);
    return () => window.clearTimeout(timer);
  }, [phase, latest]);

  if (!latest || !phase) return null;
  if (phase === 'reloading') {
    return createPortal(
      <div className="fixed inset-x-0 top-3 z-[99] flex justify-center px-4" role="status" aria-live="polite" data-update="reloading">
        <div className="flex items-center gap-3 rounded-xl border border-bronze/40 bg-navy px-4 py-3 text-sm text-parchment shadow-lift">
          <Loader2 size={18} className="animate-spin text-bronze-light" />
          <span><b className="font-semibold">{t('update.loaded')}</b> {t('update.reloading')}</span>
        </div>
      </div>,
      document.body,
    );
  }
  if (hidden) return null;
  return createPortal(
    <div className="print-hide fixed inset-x-0 top-2 z-[99] flex justify-center px-3" role="status" aria-live="polite" data-update="banner">
      <div className="flex max-w-full items-center gap-2 rounded-xl border border-bronze/40 bg-navy py-1.5 pl-3 pr-1.5 text-sm text-parchment shadow-lift">
        <Sparkles size={16} className="shrink-0 text-bronze-light" />
        <span className="min-w-0 truncate"><b className="font-semibold">{t('update.ready')}</b><span className="hidden text-parchment/70 sm:inline"> — {t('update.readyText')}</span></span>
        <button className="btn-gold shrink-0 !px-3 !py-1 text-xs" onClick={() => void reloadTo(latest)} data-update-now>
          <RefreshCw size={14} />{t('update.now')}
        </button>
        <button className="shrink-0 rounded-md p-1 text-parchment/60 hover:bg-white/10 hover:text-parchment" onClick={() => setHidden(true)} aria-label={t('update.later')} title={t('update.later')}><X size={15} /></button>
      </div>
    </div>,
    document.body,
  );
}
