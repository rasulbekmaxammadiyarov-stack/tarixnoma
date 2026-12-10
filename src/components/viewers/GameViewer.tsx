import { Pencil } from 'lucide-react';
import { isFileLink } from '@/lib/files';
import { useAuth } from '@/auth/AuthContext';
import type { Resource } from '@/data/types';
import { META } from '@/data/gameMeta';
import { useI18n } from '@/i18n';
import { useStore } from '@/context/store';
import Modal from '../Modal';
import ResourceActions from '../ResourceActions';
import TimelineBuilder from '@/games/TimelineBuilder';
import MatchingGame from '@/games/MatchingGame';
import EraQuiz from '@/games/EraQuiz';
import WhoAmI from '@/games/WhoAmI';
import TrueFalseDuel from '@/games/TrueFalseDuel';
import HistoryChest from '@/games/HistoryChest';
import SourceQuiz from '@/games/SourceQuiz';
import ChoiceGame from '@/games/ChoiceGame';
import RouteGame from '@/games/RouteGame';
import QuickGame from '@/games/QuickGames';
import GameShell from '@/games/GameShell';
import DrawButton, { ScoreButton } from '../DrawButton';

/** Does the material have enough content for its engine? */
export function gameReady(r: Resource): boolean {
  const meta = r.game ? META[r.game] : undefined;
  if (!meta) return true;
  switch (meta.engine) {
    case 'timeline': return new Set((r.events ?? []).map((e) => e.year)).size >= 3;
    case 'matching': return (r.terms ?? []).length >= 2;
    case 'era': return (r.eras?.length ?? 0) >= 2 || (r.mapQuestions?.length ?? 0) >= 1;
    case 'map': return (r.mapQuestions?.length ?? 0) >= 1;
    case 'whoami': return (r.persons ?? []).some((p) => p.facts.length > 0);
    case 'truefalse': return (r.statements?.length ?? 0) >= 1;
    case 'chest': return (r.words?.length ?? 0) >= 1;
    case 'source': return (r.quotes?.length ?? 0) >= 1;
    case 'route': return (r.routes ?? []).some((x) => x.stops.length >= 3);
    case 'quick':
      if (r.game === 'quickpair') return (r.terms?.length ?? 0) >= 2;
      if (r.game === 'quicktf') return (r.statements?.length ?? 0) >= 1;
      return new Set((r.events ?? []).map((e) => e.year)).size >= 3;
    case 'choice': return (r.rounds ?? []).some((x) => x.options.length >= 2);
    default: return true;
  }
}

export default function GameViewer({ r, onClose }: { r: Resource; onClose: () => void }) {
  const { t, tr } = useI18n();
  const { startEdit } = useStore();
  const { canManage } = useAuth();
  const meta = r.game ? META[r.game] : undefined;
  const enough = gameReady(r);

  const body = !meta ? (
    <div className="py-10 text-center">
      <p className="text-navy-500">{tr(r.description)}</p>
      {r.url && !isFileLink(r.url) && <a className="btn-gold mt-4" href={r.url} target="_blank" rel="noopener noreferrer">{t('common.play')}</a>}
    </div>
  ) : !enough ? (
    <div className="py-10 text-center">
      <p className="mx-auto max-w-md text-navy-500">{t('games.notEnough')}</p>
      {canManage && <button className="btn-gold mt-4" onClick={() => startEdit(r)}><Pencil size={16} />{t('common.edit')}</button>}
    </div>
  ) : meta.engine === 'quick' ? (
    <QuickGame r={r} meta={meta} />
  ) : (
    <GameShell meta={meta}>
      {meta.engine === 'timeline' && <TimelineBuilder events={r.events ?? []} />}
      {meta.engine === 'matching' && <MatchingGame terms={r.terms ?? []} />}
      {meta.engine === 'era' && <EraQuiz eras={r.eras ?? []} mapQuestions={r.mapQuestions ?? []} />}
      {meta.engine === 'map' && <EraQuiz eras={[]} mapQuestions={r.mapQuestions ?? []} only="map" />}
      {meta.engine === 'whoami' && <WhoAmI persons={r.persons ?? []} meta={meta} />}
      {meta.engine === 'truefalse' && <TrueFalseDuel statements={r.statements ?? []} meta={meta} />}
      {meta.engine === 'chest' && <HistoryChest words={r.words ?? []} meta={meta} />}
      {meta.engine === 'source' && <SourceQuiz quotes={r.quotes ?? []} meta={meta} />}
      {meta.engine === 'choice' && <ChoiceGame items={r.rounds ?? []} meta={meta} />}
      {meta.engine === 'route' && <RouteGame routes={r.routes ?? []} meta={meta} />}
    </GameShell>
  );

  return (
    <Modal title={tr(r.title)} subtitle={`${t('grade.label', { n: r.grade })} · ${meta ? tr(meta.title) : tr(r.description)}`} onClose={onClose} size="xl"
      actions={<><ScoreButton /><DrawButton grade={r.grade} /><ResourceActions r={r} /></>}>
      <div className="p-4 sm:p-6">{body}</div>
    </Modal>
  );
}
