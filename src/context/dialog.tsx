import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useI18n } from '@/i18n';

interface ConfirmOpts { title: string; message: string; hint?: string; confirmLabel?: string; danger?: boolean }
type ToastKind = 'success' | 'error' | 'info';
interface DialogValue {
  confirm: (o: ConfirmOpts) => Promise<boolean>;
  toast: (text: string, kind?: ToastKind) => void;
}

const DialogContext = createContext<DialogValue | null>(null);

export function DialogProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [pending, setPending] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);
  const [toasts, setToasts] = useState<{ id: number; text: string; kind: ToastKind }[]>([]);
  const okRef = useRef<HTMLButtonElement>(null);

  const confirm = useCallback((o: ConfirmOpts) => new Promise<boolean>((resolve) => setPending({ ...o, resolve })), []);
  const toast = useCallback((text: string, kind: ToastKind = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((ts) => [...ts.slice(-2), { id, text, kind }]);
    setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== id)), 3500);
  }, []);

  const close = (v: boolean) => { pending?.resolve(v); setPending(null); };

  useEffect(() => {
    if (!pending) return;
    okRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); close(false); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending]);

  return (
    <DialogContext.Provider value={{ confirm, toast }}>
      {children}
      {pending && (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-navy-900/60 p-4 backdrop-blur-sm" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title"
          onMouseDown={(e) => e.target === e.currentTarget && close(false)}>
          <div className="frame w-full max-w-md animate-pop p-6">
            <div className="flex gap-4">
              <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-full ${pending.danger ? 'bg-red-100 text-red-700' : 'bg-bronze-pale text-bronze'}`}>
                <AlertTriangle size={24} />
              </span>
              <div className="min-w-0">
                <h2 id="confirm-title" className="text-xl font-semibold text-navy">{pending.title}</h2>
                <p className="mt-1 text-[15px] text-ink">{pending.message}</p>
                {pending.hint && <p className="mt-2 text-sm text-navy-500">{pending.hint}</p>}
              </div>
            </div>
            <div className="meander my-5 opacity-60" />
            <div className="flex justify-end gap-2">
              <button className="btn-outline" onClick={() => close(false)}>{t('common.cancel')}</button>
              <button ref={okRef} className={pending.danger ? 'btn bg-red-700 text-white hover:bg-red-800' : 'btn-gold'} onClick={() => close(true)}>
                {pending.confirmLabel ?? t('common.confirm')}
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="pointer-events-none fixed bottom-4 left-1/2 z-[90] flex w-[min(92vw,420px)] -translate-x-1/2 flex-col gap-2" aria-live="polite">
        {toasts.map((x) => (
          <div key={x.id} className={`pointer-events-auto flex items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-lift animate-fade-in
            ${x.kind === 'error' ? 'border-red-300 bg-red-50 text-red-800' : x.kind === 'info' ? 'border-parchment-400 bg-parchment-50 text-navy' : 'border-emerald-300 bg-emerald-50 text-emerald-900'}`}>
            {x.kind === 'error' ? <AlertTriangle size={18} /> : x.kind === 'info' ? <Info size={18} /> : <CheckCircle2 size={18} />}
            <span className="flex-1">{x.text}</span>
            <button onClick={() => setToasts((ts) => ts.filter((y) => y.id !== x.id))} aria-label={t('common.close')}><X size={16} /></button>
          </div>
        ))}
      </div>
    </DialogContext.Provider>
  );
}

export function useDialog() {
  const ctx = useContext(DialogContext);
  if (!ctx) throw new Error('useDialog must be used inside DialogProvider');
  return ctx;
}
