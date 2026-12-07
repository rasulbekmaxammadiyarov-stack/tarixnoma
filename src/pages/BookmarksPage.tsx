import { Trash2 } from 'lucide-react';
import { useI18n } from '@/i18n';
import { useStore } from '@/context/store';
import ResourceCard, { EmptyState } from '@/components/ResourceCard';

export default function BookmarksPage() {
  const { t } = useI18n();
  const { visible: resources, bookmarks, clearBookmarks } = useStore();
  const custom = resources.filter((r) => r.custom);
  const saved = bookmarks.map((id) => resources.find((r) => r.id === id)).filter(Boolean) as typeof resources;
  return (
    <div className="space-y-10">
      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="kicker">{t('nav.bookmarks')}</p>
            <h1 className="mt-1 text-3xl font-semibold text-navy">{t('bookmarks.title')}</h1>
            <p className="mt-1 text-navy-500">{t('bookmarks.subtitle')}</p>
          </div>
          {saved.length > 0 && <button className="btn-ghost text-red-700" onClick={clearBookmarks}><Trash2 size={16} />{t('bookmarks.clear')}</button>}
        </div>
        <div className="mt-6">
          {saved.length === 0 ? <EmptyState title={t('bookmarks.empty')} hint={t('bookmarks.emptyHint')} />
            : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">{saved.map((r) => <ResourceCard key={r.id} r={r} showGrade />)}</div>}
        </div>
      </section>
      {custom.length > 0 && (
        <section>
          <h2 className="text-2xl font-semibold text-navy">{t('upload.myMaterials')}</h2>
          <div className="meander my-3 w-40" />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">{custom.map((r) => <ResourceCard key={r.id} r={r} showGrade />)}</div>
        </section>
      )}
    </div>
  );
}
