import { Crown, Lock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '@/context/store';
import { useAuth } from '@/auth/AuthContext';
import { useI18n } from '@/i18n';
import Modal from '../Modal';
import LessonViewer from './LessonViewer';
import SlidesViewer from './SlidesViewer';
import VideoViewer from './VideoViewer';
import QuizViewer from './QuizViewer';
import GameViewer from './GameViewer';
import { useProtectedView } from '@/lib/security';

export default function ResourceViewer() {
  const { active, open } = useStore();
  const { canAccess } = useAuth();
  const { t, tr } = useI18n();
  const navigate = useNavigate();
  // every material on screen is protected content (hidden in the background, capture shield)
  useProtectedView(!!active);
  if (!active) return null;
  const close = () => open(null);
  // PRO materials are locked for free accounts only when the admin has switched paid mode on
  if (!canAccess(active.tier, active.locked)) {
    return (
      <Modal size="md" title={tr(active.title)} onClose={close}>
        <div className="flex flex-col items-center p-8 text-center">
          <span className="grid h-16 w-16 place-items-center rounded-2xl bg-navy text-bronze-light shadow-lift"><Lock size={28} /></span>
          <p className="mt-4 flex items-center gap-1.5 font-crest text-sm font-bold uppercase tracking-[0.2em] text-bronze"><Crown size={16} />{t('tier.pro')}</p>
          <h3 className="mt-2 text-2xl font-semibold text-navy">{t('tier.lockedTitle')}</h3>
          <p className="mt-2 max-w-sm text-sm text-navy-500">{t('tier.lockedText')}</p>
          <div className="mt-6 flex w-full flex-col gap-2 sm:w-auto sm:flex-row" data-locked-viewer>
            <button className="btn-gold justify-center" onClick={() => { close(); navigate('/subscription'); }} data-locked-activate><Crown size={16} />{t('sub.activate')}</button>
            <button className="btn-ghost justify-center" onClick={close}>{t('common.close')}</button>
          </div>
        </div>
      </Modal>
    );
  }
  const props = { r: active, onClose: close };
  switch (active.type) {
    case 'lesson': return <LessonViewer key={active.id} {...props} />;
    case 'slides': return <SlidesViewer key={active.id} {...props} />;
    case 'video': return <VideoViewer key={active.id} {...props} />;
    case 'quiz': return <QuizViewer key={active.id} {...props} />;
    case 'game': return <GameViewer key={active.id} {...props} />;
  }
}
