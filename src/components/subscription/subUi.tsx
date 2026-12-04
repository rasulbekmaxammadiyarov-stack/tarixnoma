import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AlertTriangle, Copy, Crown, Lock, X } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { useI18n } from '@/i18n';
import { WARN_DAYS } from '@/config/subscriptionConfig';
import Modal from '../Modal';

/** "05.01.2027" */
export const fmtDate = (ts?: number) => {
  if (!ts) return '—';
  const d = new Date(ts);
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
};

const today = () => new Date().toISOString().slice(0, 10);
const get = (k: string, store: Storage) => { try { return store.getItem(k); } catch { return null; } };
const put = (k: string, v: string, store: Storage) => { try { store.setItem(k, v); } catch { /* ignore */ } };

/** header chip: how long Pro lasts ("Bepul Pro: 24 kun"); only while subscriptions are enforced */
export function ProBadge() {
  const { t } = useI18n();
  const { sub, paidMode } = useAuth();
  if (!paidMode || !['trial', 'active', 'expired'].includes(sub.kind)) return null;
  const expired = sub.kind === 'expired';
  const warn = !expired && sub.daysLeft <= WARN_DAYS;
  const label = expired ? t('sub.badge_expired') : t(sub.kind === 'trial' ? 'sub.badge_trial' : 'sub.badge_active', { n: sub.daysLeft });
  return (
    <Link to="/subscription" data-pro-badge={sub.kind} title={expired ? t('sub.expiredTitle') : t(sub.kind === 'trial' ? 'sub.trialTitle' : 'sub.badgeTitle', { n: sub.daysLeft })}
      className={`tnum hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-bold transition sm:inline-flex ${
        expired ? 'border-red-300 bg-red-50 text-red-800 hover:bg-red-100' : warn ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100' : 'border-bronze/40 bg-gradient-to-r from-bronze-pale to-amber-50 text-bronze-dark hover:border-bronze'}`}>
      {expired ? <Lock size={13} /> : <Crown size={13} />}{label}
    </Link>
  );
}

/**
 * Banner above every page: a warning in the last WARN_DAYS days (can be hidden for today), and a fixed notice
 * once Pro has ended. When it ends, a window offering the subscription opens once per visit.
 */
export function SubscriptionBanner() {
  const { t } = useI18n();
  const { sub, paidMode } = useAuth();
  const loc = useLocation();
  const [hidden, setHidden] = useState(() => get('tarixnoma.subWarnHidden', localStorage) === today());
  const [prompt, setPrompt] = useState(false);
  const expired = paidMode && (sub.kind === 'expired' || sub.kind === 'none');
  const onSubPage = loc.pathname === '/subscription';
  useEffect(() => {
    if (expired && !onSubPage && get('tarixnoma.subPrompted', sessionStorage) !== '1') { put('tarixnoma.subPrompted', '1', sessionStorage); setPrompt(true); }
  }, [expired, onSubPage]);
  if (!paidMode || onSubPage) return null;
  if (expired) {
    return (
      <>
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-red-200 bg-gradient-to-r from-red-50 to-amber-50 p-4 sm:flex-row sm:items-center sm:p-5" role="alert" data-sub-banner="expired">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-red-600 text-white"><Lock size={20} /></span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg font-semibold text-navy">{t('sub.expiredTitle')}</p>
            <p className="text-sm text-navy-700">{t('sub.expiredText')}</p>
          </div>
          <Link to="/subscription" className="btn-gold shrink-0 justify-center"><Crown size={16} />{t('sub.activate')}</Link>
        </div>
        {prompt && (
          <Modal size="md" title={t('sub.expiredTitle')} onClose={() => setPrompt(false)}>
            <div className="flex flex-col items-center p-6 text-center sm:p-8" data-sub-prompt>
              <span className="grid h-16 w-16 place-items-center rounded-2xl bg-navy text-bronze-light shadow-lift"><Crown size={30} /></span>
              <p className="mt-4 max-w-sm text-navy-700">{t('sub.expiredText')}</p>
              <div className="mt-6 flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                <Link to="/subscription" className="btn-gold justify-center" onClick={() => setPrompt(false)}><Crown size={16} />{t('sub.activate')}</Link>
                <button className="btn-ghost justify-center" onClick={() => setPrompt(false)}>{t('sub.later')}</button>
              </div>
            </div>
          </Modal>
        )}
      </>
    );
  }
  if ((sub.kind === 'trial' || sub.kind === 'active') && sub.daysLeft <= WARN_DAYS && !hidden) {
    return (
      <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:items-center" role="status" data-sub-banner="warn">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-500 text-white"><AlertTriangle size={19} /></span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-navy">{t(sub.kind === 'trial' ? 'sub.warnTitle_trial' : 'sub.warnTitle_active', { n: sub.daysLeft })}</p>
          <p className="text-sm text-navy-700">{t('sub.warnText')}</p>
        </div>
        <Link to="/subscription" className="btn-gold hidden shrink-0 sm:inline-flex"><Crown size={16} />{t('sub.activate')}</Link>
        <button className="shrink-0 rounded-lg p-1.5 text-navy-500 hover:bg-amber-100" onClick={() => { put('tarixnoma.subWarnHidden', today(), localStorage); setHidden(true); }} aria-label={t('common.close')}><X size={18} /></button>
      </div>
    );
  }
  return null;
}

/** copies `text` (digits only for a card); the label turns into "Nusxalandi ✓" for 2 s */
export function CopyBtn({ text, disabled, className = '' }: { text: string; disabled?: boolean; className?: string }) {
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); } catch {
      const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch { /* ignore */ } ta.remove();
    }
    setDone(true); window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setDone(false), 2000);
  };
  return (
    <button type="button" onClick={() => void copy()} disabled={disabled} data-copy-card={done ? 'done' : 'idle'} aria-live="polite"
      className={`inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-semibold ring-1 ring-white/15 transition disabled:opacity-40 ${done ? 'bg-emerald-600 text-white' : 'bg-white/15 text-white hover:bg-white/25'} ${className}`}>
      {!done && <Copy size={16} />}{done ? t('sub.copied') : t('sub.copy')}
    </button>
  );
}
