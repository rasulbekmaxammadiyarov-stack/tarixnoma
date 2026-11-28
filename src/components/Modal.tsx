import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Maximize2, Minimize2, X } from 'lucide-react';
import { useI18n } from '@/i18n';

interface Props {
  title: ReactNode;
  subtitle?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  actions?: ReactNode;
  size?: 'md' | 'lg' | 'xl';
  /** show a fullscreen toggle (presentation / classroom) */
  allowFullscreen?: boolean;
  dark?: boolean;
  /** stacking class, e.g. 'z-[70]' for a window opened above another full-screen view */
  z?: string;
}

/** Only the top-most open modal reacts to Escape. */
const stack: number[] = [];
let nextId = 1;

export function useFullscreen<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [isFs, setIsFs] = useState(false);
  useEffect(() => {
    const h = () => setIsFs(document.fullscreenElement === ref.current && !!ref.current);
    document.addEventListener('fullscreenchange', h);
    return () => document.removeEventListener('fullscreenchange', h);
  }, []);
  const toggle = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await ref.current?.requestFullscreen();
    } catch { /* fullscreen not allowed (e.g. iframe) */ }
  };
  return { ref, isFs, toggle };
}

export default function Modal({ title, subtitle, onClose, children, actions, size = 'lg', allowFullscreen, dark, z = 'z-50' }: Props) {
  const { t } = useI18n();
  const { ref, isFs, toggle } = useFullscreen<HTMLDivElement>();

  const idRef = useRef(0);
  useEffect(() => {
    const id = (idRef.current = nextId++);
    stack.push(id);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { stack.splice(stack.indexOf(id), 1); document.body.style.overflow = prev; };
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement && stack[stack.length - 1] === idRef.current) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const width = { md: 'max-w-xl', lg: 'max-w-4xl', xl: 'max-w-6xl' }[size];
  return (
    <div className={`fixed inset-0 ${z} flex items-end justify-center bg-navy-900/60 backdrop-blur-sm sm:items-center sm:p-4`} onMouseDown={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true">
      <div ref={ref} className={`flex max-h-[96vh] w-full ${width} animate-fade-in flex-col overflow-hidden rounded-t-2xl shadow-lift sm:rounded-2xl ${dark || isFs ? 'bg-navy-900 text-parchment' : 'bg-parchment-50 text-ink'} ${isFs ? '!max-h-none !max-w-none rounded-none' : ''}`}>
        <div className={`flex items-start gap-3 border-b px-4 py-3 sm:px-6 ${dark || isFs ? 'border-white/10' : 'border-parchment-300'}`}>
          <div className="min-w-0 flex-1">
            <h2 className={`truncate text-lg font-semibold sm:text-xl ${dark || isFs ? 'text-parchment' : 'text-navy'}`}>{title}</h2>
            {subtitle && <div className={`mt-0.5 text-xs sm:text-sm ${dark || isFs ? 'text-parchment/60' : 'text-navy-500'}`}>{subtitle}</div>}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {actions}
            {allowFullscreen && (
              <button onClick={toggle} className={`rounded-lg p-2 ${dark || isFs ? 'hover:bg-white/10' : 'hover:bg-parchment-200'}`} title={isFs ? t('common.exitFullscreen') : t('common.fullscreen')} aria-label={t('common.fullscreen')}>
                {isFs ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
              </button>
            )}
            <button onClick={() => (document.fullscreenElement ? document.exitFullscreen().then(onClose) : onClose())} className={`rounded-lg p-2 ${dark || isFs ? 'hover:bg-white/10' : 'hover:bg-parchment-200'}`} aria-label={t('common.close')} title={t('common.close')}>
              <X size={18} />
            </button>
          </div>
        </div>
        <div className="scrollbar-thin flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
