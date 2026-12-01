import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { EyeOff, LogOut, MonitorSmartphone, ShieldAlert, TimerReset } from 'lucide-react';
import { useI18n } from '@/i18n';
import { useAuth } from '@/auth/AuthContext';
import type { User } from '@/auth/types';
import { useDialog } from '@/context/dialog';
import { useOverlayRoot } from '@/lib/useOverlayRoot';
import { deviceLabel, sessionApi, useProtectedCount, type EndReason } from '@/lib/security';

/*
 * Security & anti-piracy guard for every non-admin account (admins are never restricted):
 *  - one active device: a replaced device is signed out within seconds (Realtime + 15 s check + on focus);
 *    the database refuses its data anyway (supabase/security.sql)
 *  - idle sign-out after the admin-set minutes (paused in full screen and while a video plays)
 *  - no copy / context menu / dragging / print / save / view-source / DevTools / capture shortcuts
 *  - protected content (materials, books) is hidden while the window is in the background, while DevTools
 *    seem open and right after a capture shortcut, and carries a moving per-user watermark
 * A browser cannot stop operating-system screenshots or a phone camera; the watermark shows whose account
 * a copy came from.
 */
export default function SecurityGuard() {
  const { user, isAdmin, backend, settings, endNotice, dismissEndNotice } = useAuth();
  const guarded = !!user && !isAdmin;
  return (
    <>
      {guarded && backend === 'supabase' && <SessionWatch userId={user.id} />}
      {guarded && <IdleWatch minutes={settings.idleMinutes ?? 40} />}
      {guarded && <CaptureGuard user={user} />}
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

/* ── 2. idle sign-out ── */
const WARN_MS = 60_000;
function IdleWatch({ minutes }: { minutes: number }) {
  const { t } = useI18n();
  const { forceLogout } = useAuth();
  const root = useOverlayRoot();
  const last = useRef(Date.now());
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    const limit = Math.max(5, minutes) * 60_000;
    let lastMove = 0;
    const act = () => { last.current = Date.now(); };
    const move = () => { const n = Date.now(); if (n - lastMove > 2000) { lastMove = n; act(); } };
    const evs: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'];
    evs.forEach((e) => window.addEventListener(e, act, { passive: true, capture: true }));
    window.addEventListener('pointermove', move, { passive: true });
    const iv = window.setInterval(() => {
      // showing a lesson on the projector is not idleness: full screen or a playing video keeps the session
      const busy = !!document.fullscreenElement || [...document.querySelectorAll('video')].some((v) => !v.paused && !v.ended);
      if (busy) last.current = Date.now();
      const idle = Date.now() - last.current;
      if (idle >= limit) { window.clearInterval(iv); sessionApi.log('idle', `${minutes} min`); void forceLogout('idle'); return; }
      setLeft(idle >= limit - WARN_MS ? Math.ceil((limit - idle) / 1000) : null);
    }, 1000);
    return () => {
      evs.forEach((e) => window.removeEventListener(e, act, { capture: true } as EventListenerOptions));
      window.removeEventListener('pointermove', move);
      window.clearInterval(iv);
    };
  }, [minutes]); // eslint-disable-line react-hooks/exhaustive-deps

  if (left === null) return null;
  return createPortal(
    <div className="fixed inset-0 z-[97] grid place-items-center bg-navy-900/60 p-4 backdrop-blur-sm" role="alertdialog" aria-modal="true" aria-labelledby="idle-title" data-idle-warning>
      <div className="frame plain w-full max-w-sm p-6 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-amber-100 text-amber-800"><TimerReset size={26} /></span>
        <h2 id="idle-title" className="mt-3 font-display text-xl font-semibold text-navy">{t('security.idleTitle')}</h2>
        <p className="mt-1 text-sm text-navy-500">{t('security.idleText', { n: left })}</p>
        <button className="btn-primary mt-5 w-full" onClick={() => { last.current = Date.now(); setLeft(null); }} autoFocus>{t('security.idleStay')}</button>
      </div>
    </div>,
    root,
  );
}

/* ── 3. anti-capture, shield, watermark, DevTools ── */
type Shield = 'blur' | 'capture' | 'devtools' | null;
const editable = (el: EventTarget | null) => {
  const n = el as HTMLElement | null;
  return !!n && (n.tagName === 'INPUT' || n.tagName === 'TEXTAREA' || n.isContentEditable || !!n.closest?.('input,textarea,[contenteditable="true"]'));
};

function CaptureGuard({ user }: { user: User }) {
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
    document.addEventListener('dragstart', drag, true);
    window.addEventListener('keydown', keys, true);
    window.addEventListener('keyup', keys, true);
    window.addEventListener('beforeprint', printing);
    return () => {
      html.classList.remove('protected'); document.body.removeAttribute('data-print-block');
      document.removeEventListener('copy', stop, true);
      document.removeEventListener('cut', stop, true);
      document.removeEventListener('contextmenu', stop, true);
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
    window.addEventListener('blur', hide);
    window.addEventListener('focus', show);
    document.addEventListener('visibilitychange', vis);
    return () => { window.removeEventListener('blur', hide); window.removeEventListener('focus', show); document.removeEventListener('visibilitychange', vis); };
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
  return (
    <>
      {count > 0 && <Watermark user={user} onTamper={() => { sessionApi.log('devtools', 'watermark removed'); setShield('capture'); window.setTimeout(() => setShield((s) => (s === 'capture' ? null : s)), 2500); }} />}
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

/**
 * Moving, see-through "name · login · ID · date time" over protected content (also in full screen).
 * Built as plain DOM outside React, so removing or hiding it (e.g. with DevTools) just makes it come back.
 */
function Watermark({ user, onTamper }: { user: User; onTamper: () => void }) {
  const root = useOverlayRoot();
  const tamper = useRef(onTamper); tamper.current = onTamper;
  useEffect(() => {
    const pad = (n: number) => String(n).padStart(2, '0');
    const text = () => {
      const d = new Date();
      return `${user.name} · ${user.login} · ID ${user.id.slice(0, 8).toUpperCase()} · ${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    };
    let host: HTMLDivElement | null = null;
    let inner: HTMLDivElement | null = null;
    const build = () => {
      host?.remove();
      host = document.createElement('div');
      host.setAttribute('aria-hidden', 'true');
      host.dataset.watermark = '';
      host.style.cssText = 'position:fixed;inset:0;z-index:90;pointer-events:none;user-select:none;overflow:hidden;';
      inner = document.createElement('div');
      inner.style.cssText = 'position:absolute;inset:-30%;display:flex;flex-direction:column;justify-content:space-around;transition:transform 2s ease-in-out;transform:rotate(-24deg);';
      for (let row = 0; row < 9; row++) {
        const p = document.createElement('p');
        p.style.cssText = `white-space:nowrap;font:600 15px/1.2 Inter,system-ui,sans-serif;letter-spacing:.02em;color:rgba(120,113,108,.17);text-shadow:0 0 1px rgba(255,255,255,.12);margin:0 0 0 ${row % 2 ? '-12rem' : '0'};`;
        inner.appendChild(p);
      }
      host.appendChild(inner);
      fill();
      root.appendChild(host);
    };
    const fill = () => { const s = Array.from({ length: 6 }, text).join('      '); inner?.querySelectorAll('p').forEach((p) => { p.textContent = s; }); };
    const moveIt = () => { if (inner) inner.style.transform = `translate(${Math.round(Math.random() * 160 - 80)}px, ${Math.round(Math.random() * 120 - 60)}px) rotate(-24deg)`; };
    build();
    const clock = window.setInterval(fill, 30_000);
    const move = window.setInterval(moveIt, 20_000);
    const guard = window.setInterval(() => {
      const cs = host && host.isConnected ? getComputedStyle(host) : null;
      const gone = !cs || cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.5 || !inner?.isConnected || (inner.textContent ?? '').length < 20;
      if (gone) { build(); tamper.current(); }
    }, 2000);
    return () => { window.clearInterval(clock); window.clearInterval(move); window.clearInterval(guard); host?.remove(); };
  }, [root, user.id, user.name, user.login]);
  return null;
}

/* ── notice after the system ended a sign-in ── */
function EndNotice({ reason, onClose }: { reason: EndReason; onClose: () => void }) {
  const { t } = useI18n();
  const Icon = reason === 'idle' ? TimerReset : reason === 'reset' ? LogOut : MonitorSmartphone;
  return createPortal(
    <div className="fixed inset-0 z-[98] grid place-items-center bg-navy-900/70 p-4 backdrop-blur-sm" role="alertdialog" aria-modal="true" aria-labelledby="end-title" data-end-notice={reason}>
      <div className="frame plain w-full max-w-md p-6 text-center">
        <span className={`mx-auto grid h-14 w-14 place-items-center rounded-2xl ${reason === 'idle' ? 'bg-amber-100 text-amber-800' : 'bg-red-50 text-red-700'}`}><Icon size={26} /></span>
        <h2 id="end-title" className="mt-3 font-display text-xl font-semibold text-navy">{t(`security.end_${reason}`)}</h2>
        <p className="mt-2 text-sm text-navy-500">{t(`security.end_${reason}Text`)}</p>
        <button className="btn-primary mt-5 w-full" onClick={onClose} autoFocus>{t('security.understood')}</button>
      </div>
    </div>,
    document.body,
  );
}
