import { CheckCircle2 as CloudCheck, CloudAlert, Download } from 'lucide-react';
import { useI18n } from '@/i18n';
import { useStore } from '@/context/store';

export function formatWhen(ts: number | null, t: (k: string, v?: Record<string, string | number>) => string) {
  if (!ts) return t('save.never');
  const d = new Date(ts), now = new Date();
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  if (now.getTime() - ts < 60_000) return t('save.justNow');
  if (d.toDateString() === now.toDateString()) return t('save.today', { time: hm });
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()} ${hm}`;
}

/** Subtle "last saved" line with a backup reminder when changes are newer than the last export. */
export default function SaveStatus({ compact = false }: { compact?: boolean }) {
  const { t } = useI18n();
  const { lastSaved, lastExport, needsBackup, exportDb, cloud } = useStore();
  return (
    <div className={`rounded-lg border ${needsBackup ? 'border-amber-300/70 bg-amber-50/70' : 'border-parchment-300 bg-parchment-50/70'} ${compact ? 'p-2.5' : 'p-3'} text-xs`} role="status">
      <p className="flex items-center gap-1.5 font-semibold text-emerald-800">
        <CloudCheck size={14} className="shrink-0" /><span className="flex-1">{compact ? t('save.savedShort') : t('save.saved')}</span>
        <span className="tnum shrink-0 font-normal text-navy-500">{formatWhen(lastSaved, t)}</span>
      </p>
      {cloud !== 'local' && (
        <p className={`mt-1 flex items-center gap-1.5 font-medium ${cloud === 'error' ? 'text-red-700' : 'text-navy-700'}`}>
          <span className={`h-2 w-2 rounded-full ${cloud === 'synced' ? 'bg-emerald-500' : cloud === 'loading' ? 'animate-pulse bg-amber-400' : 'bg-red-500'}`} />
          {cloud === 'synced' ? t('remote.synced') : cloud === 'loading' ? t('remote.loading') : t('remote.loadError')}
        </p>
      )}
      {/* in cloud mode Supabase is the copy; the local JSON backup reminder would contradict it */}
      {cloud === 'local' && <p className="mt-1 flex justify-between gap-2 text-navy-500"><span>{t('save.lastBackup')}</span><span className="tnum shrink-0">{formatWhen(lastExport, t)}</span></p>}
      {needsBackup && (
        <div className={`mt-2 flex gap-2 ${compact ? 'flex-col' : 'items-center justify-between'}`}>
          <span className="flex items-start gap-1 font-medium text-amber-800"><CloudAlert size={14} className="mt-px shrink-0" />{t('save.reminder')}</span>
          <button className="inline-flex shrink-0 items-center justify-center gap-1 rounded-md bg-navy px-2 py-1 font-semibold text-parchment hover:bg-navy-900" onClick={exportDb}>
            <Download size={12} />{t('save.backupNow')}
          </button>
        </div>
      )}
    </div>
  );
}
