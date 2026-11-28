import { FolderPlus, Pencil, Trash2 } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import type { Resource } from '@/data/types';
import { useI18n } from '@/i18n';
import { useStore } from '@/context/store';
import BookmarkButton from './BookmarkButton';

/** Edit · Delete · Bookmark buttons, used on cards and in viewer headers. */
export default function ResourceActions({ r, dark = false, size = 18 }: { r: Resource; dark?: boolean; size?: number }) {
  const { t } = useI18n();
  const { startEdit, requestDelete, setPackDialog, packs } = useStore();
  const inPack = packs.some((p) => p.items.includes(r.id));
  const { canManage } = useAuth();
  const base = `rounded-lg p-2 transition ${dark ? 'text-parchment/80 hover:bg-white/10' : 'text-navy-500 hover:bg-parchment-200'}`;
  return (
    <div className="flex items-center" onClick={(e) => e.stopPropagation()}>
      {canManage && <button className={`${base} ${dark ? 'hover:text-bronze-light' : 'hover:text-navy'}`} onClick={() => startEdit(r)} title={t('common.edit')} aria-label={`${t('common.edit')}: ${r.title.uz}`}>
        <Pencil size={size - 2} />
      </button>}
      {canManage && <button className={`${base} ${dark ? 'hover:text-red-300' : 'hover:!bg-red-50 hover:text-red-700'}`} onClick={() => requestDelete(r)} title={t('common.delete')} aria-label={`${t('common.delete')}: ${r.title.uz}`}>
        <Trash2 size={size - 2} />
      </button>}
      <button className={`${base} ${inPack ? (dark ? 'text-bronze-light' : 'text-bronze') : ''} ${dark ? 'hover:text-bronze-light' : 'hover:text-bronze'}`} onClick={() => setPackDialog({ mode: 'add', resourceId: r.id })} title={t('packs.addTitle')} aria-label={`${t('packs.addTitle')}: ${r.title.uz}`}>
        <FolderPlus size={size - 2} />
      </button>
      <BookmarkButton id={r.id} className={dark ? '!text-parchment/80 hover:!bg-white/10' : ''} />
    </div>
  );
}
