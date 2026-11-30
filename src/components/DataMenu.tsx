import { useEffect, useRef, useState } from 'react';
import { Database, Download, RotateCcw, Upload } from 'lucide-react';
import { useI18n } from '@/i18n';
import { useStore } from '@/context/store';

/** Hidden file input + the three database actions; shared by the header menu and the home page. */
export function useDataActions() {
  const { exportDb, importDb, requestReset } = useStore();
  const input = useRef<HTMLInputElement>(null);
  const fileInput = (
    <input ref={input} type="file" accept="application/json,.json" className="hidden" aria-hidden="true" tabIndex={-1}
      onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) importDb(f); }} />
  );
  return { exportDb, pickImport: () => input.current?.click(), requestReset, fileInput };
}

export default function DataMenu() {
  const { t } = useI18n();
  const { resources, cloud } = useStore();
  const { exportDb, pickImport, requestReset, fileInput } = useDataActions();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const item = 'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-navy hover:bg-parchment-200';
  const run = (fn: () => void) => () => { setOpen(false); fn(); };
  return (
    <div className="relative" ref={ref}>
      {fileInput}
      <button className={`rounded-lg p-2 text-navy hover:bg-parchment-200 ${open ? 'bg-parchment-200' : ''}`} onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu" aria-expanded={open} title={t('data.menu')} aria-label={t('data.menu')}>
        <Database size={20} />
      </button>
      {open && (
        <div role="menu" className="frame absolute right-0 top-full z-50 mt-2 w-72 animate-fade-in p-2">
          <p className="kicker px-3 pb-1 pt-2">{t('data.menu')}</p>
          <p className="px-3 pb-2 text-xs text-navy-500">{t('data.count', { n: resources.length })}</p>
          <button role="menuitem" className={item} onClick={run(exportDb)}><Download size={18} className="text-bronze" />{t('data.export')}</button>
          <button role="menuitem" className={item} onClick={run(pickImport)}><Upload size={18} className="text-bronze" />{t('data.import')}</button>
          <div className="meander my-1.5 opacity-40" />
          <button role="menuitem" className={`${item} text-red-800 hover:!bg-red-50`} onClick={run(requestReset)}><RotateCcw size={18} />{t('data.reset')}</button>
          <p className="px-3 pb-1 pt-2 text-[11px] leading-snug text-navy-500">{t(cloud !== 'local' ? 'data.hintCloud' : 'data.hint')}</p>
        </div>
      )}
    </div>
  );
}
