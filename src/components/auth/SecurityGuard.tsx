import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { EyeOff, LogOut, MonitorSmartphone, ShieldAlert } from 'lucide-react';
import { useI18n } from '@/i18n';
import { useAuth } from '@/auth/AuthContext';
import { useDialog } from '@/context/dialog';
import { useOverlayRoot } from '@/lib/useOverlayRoot';
import { deviceLabel, sessionApi, useProtectedCount, type EndReason } from '@/lib/security';

/*
 * Security & anti-piracy guard for every non-admin account (admins are never restricted):
 *  - one active device: a replaced device is signed out within seconds (Realtime + 15 s check + on focus);
 *    the database refuses its data anyway (supabase/security.sql)
 *  - no copy / context menu / dragging / print / save / view-source / DevTools / capture shortcuts
 *  - no text selection, no long-press menu (phones), no dragging of pictures / video / slides
 *  - protected content (materials, books) is hidden while the window is in the background or being left
 *    (blur, tab switch, app switcher, page hide / freeze), while DevTools seem open and right after a
 *    capture shortcut; slides, videos and tests also carry the viewer's name as a faint watermark
 * Downloads that are allowed (lesson plans, textbooks) are plain button clicks and are not affected.
 * A browser cannot stop operating-system screenshots or a phone camera.
 */
export default function SecurityGuard() {
  const { user, isAdmin, backend, endNotice, dismissEndNotice } = useAuth();
  const guarded = !!user && !isAdmin;
  return (
    <>
      {guarded && backend === 'supabase' && <SessionWatch userId={user.id} />}
      {guarded && <CaptureGuard />}
      {endNotice && <EndNotice reason={endNotice} onClose={dismissEndNotice} />}
    </>
  );
}

/* ── 1. one account = one device ── */
function SessionWatch({ userId }: { userId: string }) {
  const { forceLogout } = useAuth();
  useEffect(() => {
    let done = false;
    const check = async () => {
      if (done) return;
      try {
        const r = await sessionApi.touch();
        if (!r.ok && (r.reason === 'replaced' || r.reason === 'reset')) {
          done = true;
          sessionApi.log('forced_out', `${r.reason}: ${deviceLabel()}`);
          await forceLogout(r.reason);
        }
      } catch { /* offline — try again later */ }
    };
    const stop = sessionApi.watch(userId, () => void check());
    const iv = window.setInterval(check, 15_000);
    const onVisible = () => { if (document.visibilityState === 'visible') void check(); };
    window.addEventListener('focus', onVisible);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      done = true; stop(); window.clearInterval(iv);
      window.removeEventListener('focus', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [userId]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/* ── 2. anti-capture, shield, DevTools ── */
type Shield = 'blur' | 'capture' | 'devtools' | null;
const editable = (el: EventTarget | null) => {
  const n = el as HTMLElement | null;
  return !!n && (n.tagName === 'INPUT' || n.tagName === 'TEXTAREA' || n.isContentEditable || !!n.closest?.('input,textarea,[contenteditable="true"]'));
};

function CaptureGuard() {
  const { t } = useI18n();
  const { toast } = useDialog();
  const root = useOverlayRoot();
  const count = useProtectedCount();
  const countRef = useRef(count); countRef.current = count;
  const [shield, setShield] = useState<Shield>(null);
  const flashTimer = useRef<number>();
  const lastToast = useRef(0);

  // copy / context menu / drag / print-to-paper (unchanged deterrents) + capture & DevTools shortcuts
  useEffect(() => {
    const html = document.documentElement;
    html.classList.add('protected');
    document.body.setAttribute('data-print-block', t('protect.printBlocked'));
    const warn = (kind: 'capture_key' | 'devtools', key: string) => {
      sessionApi.log(kind, key);
      if (Date.now() - lastToast.current > 2500) { lastToast.current = Date.now(); toast(t(kind === 'devtools' ? 'security.devtoolsKey' : 'security.captureBlocked'), 'error'); }
      if (kind === 'capture_key') {
        // the copied picture (if any) is replaced, and protected content is hidden for a moment
        try { void navigator.clipboard?.writeText(' ').catch(() => undefined); } catch { /* ignore */ }
        setShield('capture');
        window.clearTimeout(flashTimer.current);
        flashTimer.current = window.setTimeout(() => setShield((s) => (s === 'capture' ? null : s)), 2500);
      }
    };
    const stop = (e: Event) => { if (!editable(e.target)) e.preventDefault(); };
    // phones: a long press selects text or opens "save image" — neither outside form fields
    const select = (e: Event) => { if (!editable(e.target)) e.preventDefault(); };
    const drag = (e: DragEvent) => { const n = e.target as HTMLElement; if (n?.closest?.('img,video,svg,a,picture,canvas,iframe')) e.preventDefault(); };
    const keys = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase(), code = e.code, mod = e.ctrlKey || e.metaKey;
      const block = () => { e.preventDefault(); e.stopPropagation(); };
      if (k === 'printscreen' || code === 'PrintScreen') { block(); warn('capture_key', 'PrintScreen'); return; }
      // Win+Shift+S / Ctrl+Shift+S, Cmd+Shift+3/4/5 (when the browser sees them)
      if (e.shiftKey && mod && (k === 's' || ['Digit3', 'Digit4', 'Digit5'].includes(code))) { block(); warn('capture_key', `${e.metaKey ? 'Meta' : 'Ctrl'}+Shift+${code.replace('Key', '').replace('Digit', '')}`); return; }
      if (k === 'f12' || (mod && e.shiftKey && ['i', 'j', 'c'].includes(k)) || (e.metaKey && e.altKey && ['i', 'j', 'c', 'u'].includes(k))) { block(); warn('devtools', k === 'f12' ? 'F12' : `Ctrl+Shift+${k.toUpperCase()}`); return; }
      if (mod && (k === 'p' || k === 's')) { block(); if (k === 'p') sessionApi.log('print', 'Ctrl+P'); return; }
      if (mod && !editable(e.target) && ['u', 'c', 'x', 'a'].includes(k)) block();
    };
    const printing = () => sessionApi.log('print', 'beforeprint');
    document.addEventListener('copy', stop, true);
    document.addEventListener('cut', stop, true);
    document.addEventListener('contextmenu', stop, true);
    document.addEventListener('selectstart', select, true);
    document.addEventListener('dragstart', drag, true);
    window.addEventListener('keydown', keys, true);
    window.addEventListener('keyup', keys, true);
    window.addEventListener('beforeprint', printing);
    return () => {
      html.classList.remove('protected'); document.body.removeAttribute('data-print-block');
      document.removeEventListener('copy', stop, true);
      document.removeEventListener('cut', stop, true);
      document.removeEventListener('contextmenu', stop, true);
      document.removeEventListener('selectstart', select, true);
      document.removeEventListener('dragstart', drag, true);
      window.removeEventListener('keydown', keys, true);
      window.removeEventListener('keyup', keys, true);
      window.removeEventListener('beforeprint', printing);
      window.clearTimeout(flashTimer.current);
    };
  }, [t, toast]);

  // background window (another app, a screen recorder, a screenshot tool): hide protected content
  useEffect(() => {
    const hide = () => {
      // clicks into an embedded player (YouTube, Office viewer) move focus into an iframe — that is not leaving
      window.setTimeout(() => {
        if (document.activeElement?.tagName === 'IFRAME' && document.visibilityState === 'visible') return;
        if (countRef.current > 0) setShield((s) => (s === 'devtools' ? s : 'blur'));
      }, 0);
    };
    const show = () => setShield((s) => (s === 'blur' ? null : s));
    const vis = () => (document.visibilityState === 'hidden' ? hide() : show());
    // leaving at once (app switcher, page hide / freeze on phones): hide synchronously, before the snapshot
    const leave = () => { if (countRef.current > 0) setShield((s) => (s === 'devtools' ? s : 'blur')); };
    window.addEventListener('blur', hide);
    window.addEventListener('focus', show);
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('pagehide', leave);
    window.addEventListener('pageshow', show);
    document.addEventListener('freeze', leave);
    return () => {
      window.removeEventListener('blur', hide); window.removeEventListener('focus', show); document.removeEventListener('visibilitychange', vis);
      window.removeEventListener('pagehide', leave); window.removeEventListener('pageshow', show); document.removeEventListener('freeze', leave);
    };
  }, []);

  // DevTools docked in the window: the page area shrinks while the window, zoom and full screen stay the same
  useEffect(() => {
    if (window.matchMedia?.('(pointer: coarse)').matches) return;
    let prev = { ow: window.outerWidth, oh: window.outerHeight, iw: window.innerWidth, ih: window.innerHeight, dpr: window.devicePixelRatio };
    let base: { iw: number; ih: number } | null = null;
    const iv = window.setInterval(() => {
      const cur = { ow: window.outerWidth, oh: window.outerHeight, iw: window.innerWidth, ih: window.innerHeight, dpr: window.devicePixelRatio };
      const sameFrame = cur.ow === prev.ow && cur.oh === prev.oh && cur.dpr === prev.dpr && !document.fullscreenElement;
      if (!base && sameFrame && (prev.iw - cur.iw > 160 || prev.ih - cur.ih > 160)) {
        base = { iw: prev.iw, ih: prev.ih };
        sessionApi.log('devtools', `${prev.iw}x${prev.ih} → ${cur.iw}x${cur.ih}`);
        setShield('devtools');
      } else if (base && (!sameFrame || (cur.iw >= base.iw - 40 && cur.ih >= base.ih - 40))) {
        base = null;
        setShield((s) => (s === 'devtools' ? null : s));
      }
      prev = cur;
    }, 800);
    return () => window.clearInterval(iv);
  }, []);

  const visible = shield === 'devtools' || (shield && count > 0);
  // the media themselves are blurred too (not only covered), so a snapshot taken under the shield shows nothing
  useEffect(() => {
    document.documentElement.classList.toggle('shielded', !!visible);
    return () => document.documentElement.classList.remove('shielded');
  }, [visible]);
  return (
    <>
      {visible && createPortal(
        <div className="fixed inset-0 z-[96] grid place-items-center bg-[#0B0907]/90 p-6 text-center text-parchment backdrop-blur-2xl" role="alert" data-shield={shield}
          onClick={() => setShield((s) => (s === 'blur' ? null : s))}>
          <div className="max-w-md">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-white/10 text-bronze-light">{shield === 'devtools' ? <ShieldAlert size={30} /> : <EyeOff size={30} />}</span>
            <p className="mt-4 font-display text-2xl font-semibold">{t(`security.shield_${shield}`)}</p>
            <p className="mt-2 text-sm text-parchment/70">{t(`security.shield_${shield}Text`)}</p>
          </div>
        </div>,
        root,
      )}
    </>
  );
}

/* ── notice after the system ended a sign-in ── */
function EndNotice({ reason, onClose }: { reason: EndReason; onClose: () => void }) {
  const { t } = useI18n();
  const Icon = reason === 'reset' ? LogOut : MonitorSmartphone;
  return createPortal(
    <div className="fixed inset-0 z-[98] grid place-items-center bg-navy-900/70 p-4 backdrop-blur-sm" role="alertdialog" aria-modal="true" aria-labelledby="end-title" data-end-notice={reason}>
      <div className="frame plain w-full max-w-md p-6 text-center">
        <span className={`mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-red-50 text-red-700`}><Icon size={26} /></span>
        <h2 id="end-title" className="mt-3 font-display text-xl font-semibold text-navy">{t(`security.end_${reason}`)}</h2>
        <p className="mt-2 text-sm text-navy-500">{t(`security.end_${reason}Text`)}</p>
        <button className="btn-primary mt-5 w-full" onClick={onClose} autoFocus>{t('security.understood')}</button>
      </div>
    </div>,
    document.body,
  );
}
