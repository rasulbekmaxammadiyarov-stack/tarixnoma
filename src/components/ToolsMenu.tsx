import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/auth/AuthContext';
import { Link } from 'react-router-dom';
import { ChevronDown, Dices, Download, FolderKanban, RotateCcw, Trophy, Upload, Wrench } from 'lucide-react';
import { useI18n } from '@/i18n';
import { useStore } from '@/context/store';
import type { Grade } from '@/data/types';
import { useDataActions } from './DataMenu';
import SaveStatus from './SaveStatus';

/** Grouped teacher utilities: classroom tools + database actions + save status. */
export default function ToolsMenu({ grade }: { grade?: Grade }) {
  const { t } = useI18n();
  const { openDraw, openScore, packs, needsBackup: backupDue } = useStore();
  const { canManage } = useAuth();
  const needsBackup = canManage && backupDue;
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

  const item = 'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-navy hover:bg-parchment-200';
  const run = (fn: () => void) => () => { setOpen(false); fn(); };
  const desc = (k: string) => <span className="block text-[11px] font-normal text-navy-500">{t(k)}</span>;

  return (
    <div className="relative" ref={ref}>
      {fileInput}
      <button onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open}
        className={`relative inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-sm font-semibold transition ${open ? 'border-bronze bg-bronze-pale text-bronze-dark' : 'border-parchment-400 bg-parchment-50 text-navy hover:border-bronze/60'}`}>
        <Wrench size={17} /><span className="hidden lg:inline">{t('tools.title')}</span><ChevronDown size={14} className={`hidden transition lg:block ${open ? 'rotate-180' : ''}`} />
        {needsBackup && <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-parchment bg-amber-500" title={t('save.reminder')} />}
      </button>
      {open && (
        <div role="menu" className="frame plain absolute right-0 top-full z-50 mt-2 w-[19rem] animate-fade-in p-2">
          <p className="eyebrow px-3 pb-1 pt-2">{t('tools.classroom')}</p>
          <Link role="menuitem" to="/packs" className={item} onClick={() => setOpen(false)}>
            <FolderKanban size={18} className="shrink-0 text-bronze" />
            <span className="flex-1 font-semibold">{t('packs.title')}{desc('tools.packsDesc')}</span>
            {packs.length > 0 && <span className="tnum rounded-full bg-parchment-200 px-1.5 text-xs text-navy-500">{packs.length}</span>}
          </Link>
          <button role="menuitem" className={item} onClick={run(() => openDraw(grade))}>
            <Dices size={18} className="shrink-0 text-bronze" /><span className="flex-1 font-semibold">{t('draw.title')}{desc('tools.drawDesc')}</span>
          </button>
          <button role="menuitem" className={item} onClick={run(() => openScore())}>
            <Trophy size={18} className="shrink-0 text-bronze" /><span className="flex-1 font-semibold">{t('score.title')}{desc('tools.scoreDesc')}</span>
          </button>
          {canManage && <>
          <div className="mx-3 my-2 h-px bg-gradient-to-r from-bronze/40 to-transparent" />
          <p className="eyebrow px-3 pb-1">{t('data.menu')}</p>
          <button role="menuitem" className={item} onClick={run(exportDb)}><Download size={17} className="text-navy-500" />{t('data.export')}</button>
          <button role="menuitem" className={item} onClick={run(pickImport)}><Upload size={17} className="text-navy-500" />{t('data.import')}</button>
          <button role="menuitem" className={`${item} text-red-800 hover:!bg-red-50`} onClick={run(requestReset)}><RotateCcw size={17} />{t('data.reset')}</button>
          <div className="px-1 pb-1 pt-2"><SaveStatus compact /></div>
          </>}
        </div>
      )}
    </div>
  );
}
