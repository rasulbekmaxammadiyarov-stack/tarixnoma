import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '@/i18n';
import { useAuth } from '@/auth/AuthContext';
import { useStore } from '@/context/store';
import { useOverlayRoot } from '@/lib/useOverlayRoot';

const editable = (el: EventTarget | null) => {
  const n = el as HTMLElement | null;
  return !!n && (n.tagName === 'INPUT' || n.tagName === 'TEXTAREA' || n.isContentEditable || !!n.closest?.('input,textarea,[contenteditable="true"]'));
};

/**
 * Deterrents against saving materials for non-admin users: no selection/copy, no context menu,
 * no image dragging, no print / save shortcuts, print output blanked, and a user watermark over
 * opened materials. (A determined user can still take screenshots — see README.)
 */
export default function Protection() {
  const { t } = useI18n();
  const { user, canSave } = useAuth();
  const { active } = useStore();
  const root = useOverlayRoot();
  const on = !!user && !canSave;

  useEffect(() => {
    const html = document.documentElement;
    if (!on) { html.classList.remove('protected'); document.body.removeAttribute('data-print-block'); return; }
    html.classList.add('protected');
    document.body.setAttribute('data-print-block', t('protect.printBlocked'));
    const stop = (e: Event) => { if (!editable(e.target)) e.preventDefault(); };
    const drag = (e: DragEvent) => { const n = e.target as HTMLElement; if (n?.closest?.('img,video,svg,a,picture,canvas,iframe')) e.preventDefault(); };
    const keys = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && (k === 'p' || k === 's' || (k === 'u' && !editable(e.target)) || ((k === 'c' || k === 'x' || k === 'a') && !editable(e.target)))) { e.preventDefault(); e.stopPropagation(); }
    };
    document.addEventListener('copy', stop, true);
    document.addEventListener('cut', stop, true);
    document.addEventListener('contextmenu', stop, true);
    document.addEventListener('dragstart', drag, true);
    window.addEventListener('keydown', keys, true);
    return () => {
      html.classList.remove('protected'); document.body.removeAttribute('data-print-block');
      document.removeEventListener('copy', stop, true);
      document.removeEventListener('cut', stop, true);
      document.removeEventListener('contextmenu', stop, true);
      document.removeEventListener('dragstart', drag, true);
      window.removeEventListener('keydown', keys, true);
    };
  }, [on, t]);

  if (!on || !active || !user) return null;
  const date = new Date().toLocaleDateString();
  const label = `${user.name} · ${user.login} · ${date}`;
  const safe = label.replace(/[<&>'"]/g, '');
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='420' height='220'><text x='10' y='120' transform='rotate(-22 210 110)' font-family='Inter,Arial,sans-serif' font-size='15' font-weight='600' fill='rgba(30,41,59,0.13)'>${safe}</text><text x='11' y='121' transform='rotate(-22 210 110)' font-family='Inter,Arial,sans-serif' font-size='15' font-weight='600' fill='rgba(255,255,255,0.11)'>${safe}</text></svg>`;
  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[63] print-hide" aria-hidden="true" data-watermark
      style={{ backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`, backgroundRepeat: 'repeat' }} />,
    root,
  );
}
