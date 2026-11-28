import type { ReactNode } from 'react';
import { RotateCcw } from 'lucide-react';
import { useI18n } from '@/i18n';

export default function GameHud({ stats, onRestart, children }: { stats: { label: string; value: ReactNode }[]; onRestart: () => void; children?: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      {stats.map((s) => (
        <div key={s.label} className="rounded-lg border border-parchment-300 bg-parchment-50 px-3 py-1.5 text-center">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-navy-500">{s.label}</div>
          <div className="tnum font-crest text-lg font-bold leading-tight text-navy">{s.value}</div>
        </div>
      ))}
      <div className="flex-1" />
      {children}
      <button className="btn-outline" onClick={onRestart}><RotateCcw size={16} />{t('common.restart')}</button>
    </div>
  );
}

export function WinBanner({ text, onRestart }: { text: string; onRestart: () => void }) {
  const { t } = useI18n();
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border-2 border-emerald-600 bg-emerald-50 px-4 py-3 text-emerald-900 animate-pop">
      <span className="text-2xl">🏆</span>
      <p className="flex-1 font-semibold">{text}</p>
      <button className="btn bg-emerald-700 text-white hover:bg-emerald-800" onClick={onRestart}><RotateCcw size={16} />{t('common.restart')}</button>
    </div>
  );
}
