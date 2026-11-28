import { Pencil } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import type { Resource } from '@/data/types';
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
import DrawButton, { ScoreButton } from '../DrawButton';

export default function GameViewer({ r, onClose }: { r: Resource; onClose: () => void }) {
  const { t, tr } = useI18n();
  const { startEdit } = useStore();
  const { canManage } = useAuth();
  const events = r.events ?? [];
  const terms = r.terms ?? [];
  const enough =
    r.game === 'timeline' ? new Set(events.map((e) => e.year)).size >= 3
      : r.game === 'matching' ? terms.length >= 2
        : r.game === 'era' ? (r.eras?.length ?? 0) >= 2 || (r.mapQuestions?.length ?? 0) >= 1
          : r.game === 'whoami' ? (r.persons ?? []).some((p) => p.facts.length > 0)
            : r.game === 'truefalse' ? (r.statements?.length ?? 0) >= 1
              : r.game === 'chest' ? (r.words?.length ?? 0) >= 1
                : r.game === 'source' ? (r.quotes?.length ?? 0) >= 1
                  : true;

  const desc = r.game ? t(`games.${r.game}.desc`) : tr(r.description);
  return (
    <Modal title={tr(r.title)} subtitle={`${t('grade.label', { n: r.grade })} · ${desc}`} onClose={onClose} size="xl" allowFullscreen actions={<><ScoreButton /><DrawButton grade={r.grade} /><ResourceActions r={r} /></>}>
      <div className="p-4 sm:p-6">
        {!enough ? (
          <div className="py-10 text-center">
            <p className="mx-auto max-w-md text-navy-500">{t('games.notEnough')}</p>
            {canManage && <button className="btn-gold mt-4" onClick={() => startEdit(r)}><Pencil size={16} />{t('common.edit')}</button>}
          </div>
        ) : (
          <>
            {r.game === 'timeline' && <TimelineBuilder events={events} />}
            {r.game === 'matching' && <MatchingGame terms={terms} />}
            {r.game === 'era' && <EraQuiz eras={r.eras ?? []} mapQuestions={r.mapQuestions ?? []} />}
            {r.game === 'whoami' && <WhoAmI persons={r.persons ?? []} />}
            {r.game === 'truefalse' && <TrueFalseDuel statements={r.statements ?? []} />}
            {r.game === 'chest' && <HistoryChest words={r.words ?? []} />}
            {r.game === 'source' && <SourceQuiz quotes={r.quotes ?? []} />}
            {!r.game && (
              <div className="py-10 text-center">
                <p className="text-navy-500">{tr(r.description)}</p>
                {r.url && <a className="btn-gold mt-4" href={r.url} target="_blank" rel="noopener noreferrer">{t('common.play')}</a>}
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
