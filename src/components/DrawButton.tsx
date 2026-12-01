import { Dices, Trophy } from 'lucide-react';
import type { Grade } from '@/data/types';
import { useI18n } from '@/i18n';
import { useStore } from '@/context/store';

/** Compact "🎲 O‘quvchi tanlash" button for tests and games. */
export default function DrawButton({ grade, dark = false, label = true }: { grade?: Grade; dark?: boolean; label?: boolean }) {
  const { t } = useI18n();
  const { openDraw } = useStore();
  return (
    <button type="button" onClick={(e) => { e.stopPropagation(); openDraw(grade); }} title={t('draw.pickStudent')} aria-label={t('draw.pickStudent')}
      className={`mr-1 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition
        ${dark ? 'border-bronze-light/50 text-bronze-light hover:bg-white/10' : 'border-bronze/40 bg-bronze-pale text-bronze-dark hover:border-bronze'}`}>
      <Dices size={16} />{label && <span className="hidden sm:inline">{t('draw.pickStudent')}</span>}
    </button>
  );
}

/** Compact "Ballar" button: opens the points tracker without leaving the activity. */
export function ScoreButton({ dark = false }: { dark?: boolean }) {
  const { t } = useI18n();
  const { openScore } = useStore();
  return (
    <button type="button" data-score-opener onClick={(e) => { e.stopPropagation(); openScore(); }} title={t('score.title')} aria-label={t('score.title')}
      className={`mr-1 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition
        ${dark ? 'border-bronze-light/50 text-bronze-light hover:bg-white/10' : 'border-parchment-400 bg-parchment-50 text-navy hover:border-bronze'}`}>
      <Trophy size={15} /><span className="hidden md:inline">{t('score.short')}</span>
    </button>
  );
}
