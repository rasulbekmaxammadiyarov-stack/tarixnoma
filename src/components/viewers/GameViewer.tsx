import { Pencil } from 'lucide-react';
import { isFileLink } from '@/lib/files';
import { useAuth } from '@/auth/AuthContext';
import type { Resource } from '@/data/types';
import { META } from '@/data/gameMeta';
import { useI18n } from '@/i18n';
import { useStore } from '@/context/store';
import Modal from '../Modal';
import ResourceActions from '../ResourceActions';
import Contest from '@/games/Contest';
import DrawButton, { ScoreButton } from '../DrawButton';

/** Does the material have enough content for its engine? */
export function gameReady(r: Resource): boolean {
  const meta = r.game ? META[r.game] : undefined;
  if (!meta) return true;
  const count = meta.data === 'statements' ? (r.statements?.length ?? 0) : (r.rounds ?? []).filter((x) => x.options.length >= 2).length;
  return count >= meta.min;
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
  ) : (
    <Contest r={r} meta={meta} />
  );

  return (
    <Modal title={tr(r.title)} subtitle={`${t('grade.label', { n: r.grade })} · ${meta ? tr(meta.title) : tr(r.description)}`} onClose={onClose} size="xl"
      actions={<><ScoreButton /><DrawButton grade={r.grade} /><ResourceActions r={r} /></>}>
      <div className="p-4 sm:p-6">{body}</div>
    </Modal>
  );
}
