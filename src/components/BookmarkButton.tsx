import { Bookmark, BookmarkCheck } from 'lucide-react';
import { useStore } from '@/context/store';
import { useI18n } from '@/i18n';

export default function BookmarkButton({ id, className = '', withLabel = false }: { id: string; className?: string; withLabel?: boolean }) {
  const { isBookmarked, toggleBookmark } = useStore();
  const { t } = useI18n();
  const on = isBookmarked(id);
  return (
    <button
      onClick={(e) => { e.stopPropagation(); toggleBookmark(id); }}
      className={`inline-flex items-center gap-1.5 rounded-lg p-2 text-sm font-medium transition ${on ? 'text-bronze' : 'text-navy-500 hover:text-bronze'} hover:bg-parchment-200 ${className}`}
      aria-pressed={on}
      title={on ? t('bookmarks.remove') : t('bookmarks.add')}
      aria-label={on ? t('bookmarks.remove') : t('bookmarks.add')}
    >
      {on ? <BookmarkCheck size={18} className="fill-bronze/15" /> : <Bookmark size={18} />}
      {withLabel && <span>{on ? t('common.saved') : t('common.save')}</span>}
    </button>
  );
}
