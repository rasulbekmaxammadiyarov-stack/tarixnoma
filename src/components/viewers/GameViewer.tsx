import { useMemo } from 'react';
import type { Resource } from '@/data/types';
import { useI18n } from '@/i18n';
import { TOPICS } from '@/data/topics';
import Modal from '../Modal';
import BookmarkButton from '../BookmarkButton';
import TimelineBuilder from '@/games/TimelineBuilder';
import MatchingGame from '@/games/MatchingGame';
import EraQuiz from '@/games/EraQuiz';

export default function GameViewer({ r, onClose }: { r: Resource; onClose: () => void }) {
  const { t, tr } = useI18n();
  // 'general' games use every topic of the grade; track games use that track's topics
  const topics = useMemo(() => TOPICS.filter((x) => x.grade === r.grade && (r.track === 'general' || x.track === r.track || x.track === 'general')), [r]);
  const events = useMemo(() => topics.flatMap((x) => x.events), [topics]);
  const terms = useMemo(() => topics.flatMap((x) => x.terms), [topics]);

  const desc = r.game ? t(`games.${r.game}.desc`) : tr(r.description);
  return (
    <Modal title={tr(r.title)} subtitle={`${t('grade.label', { n: r.grade })} · ${desc}`} onClose={onClose} size="xl" allowFullscreen actions={<BookmarkButton id={r.id} />}>
      <div className="p-4 sm:p-6">
        {r.game === 'timeline' && <TimelineBuilder events={events} />}
        {r.game === 'matching' && <MatchingGame terms={terms} />}
        {r.game === 'era' && <EraQuiz grade={r.grade} />}
        {!r.game && (
          <div className="py-10 text-center">
            <p className="text-navy-500">{tr(r.description)}</p>
            {r.url && <a className="btn-gold mt-4" href={r.url} target="_blank" rel="noopener noreferrer">{t('common.play')}</a>}
          </div>
        )}
      </div>
    </Modal>
  );
}
