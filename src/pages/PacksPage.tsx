import { CalendarClock, FolderKanban, Pencil, Play, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useI18n } from '@/i18n';
import { useStore } from '@/context/store';
import { useDialog } from '@/context/dialog';
import Crest from '@/components/Crest';
import TypeIcon, { TYPE_COLORS } from '@/components/TypeIcon';
import { EmptyState } from '@/components/ResourceCard';
import { formatWhen } from '@/components/SaveStatus';

const SAMPLE = ['lesson-g8-timurids', 'slides-g8-timurids', 'video-g8-timurids', 'game-whoami-8-uzbekistan', 'quiz-g8-timurids', 'game-timeline-8-uzbekistan'];

export default function PacksPage() {
  const { t, tr } = useI18n();
  const { packs, resources, setPackDialog, startPack, requestDeletePack, savePack } = useStore();
  const { toast } = useDialog();
  const byId = new Map(resources.map((r) => [r.id, r]));
  const sorted = [...packs].sort((a, b) => (b.lastUsed ?? b.updatedAt) - (a.lastUsed ?? a.updatedAt));

  const createSample = () => {
    const items = SAMPLE.filter((id) => byId.has(id));
    const title = t('packs.sampleTitle');
    savePack({ id: `pack-${Date.now().toString(36)}`, title, grade: 8, note: t('packs.sampleNote'), items, createdAt: Date.now(), updatedAt: Date.now() });
    toast(t('packs.created'));
  };

  return (
    <div className="space-y-8">
      <header className="frame flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:p-8">
        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-navy text-bronze-light shadow-lift"><FolderKanban size={30} /></span>
        <div className="flex-1">
          <p className="kicker">{t('packs.kicker')}</p>
          <h1 className="mt-1 text-3xl font-semibold text-navy sm:text-4xl">{t('packs.title')}</h1>
          <p className="mt-2 max-w-2xl text-navy-500">{t('packs.intro')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-gold" onClick={() => setPackDialog({ mode: 'new' })}><Plus size={16} />{t('packs.newPack')}</button>
          {packs.length === 0 && <button className="btn-outline" onClick={createSample}><Sparkles size={16} />{t('packs.sample')}</button>}
        </div>
      </header>

      {sorted.length === 0 ? <EmptyState title={t('packs.empty')} hint={t('packs.emptyHint')} /> : (
        <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
          {sorted.map((p) => {
            const items = p.items.map((id) => byId.get(id)).filter(Boolean) as typeof resources;
            const mins = items.reduce((m, r) => m + (r.type === 'video' ? r.durationMin ?? 0 : 0), 0);
            return (
              <article key={p.id} className="frame flex flex-col p-5">
                <div className="flex items-start gap-3">
                  <Crest grade={p.grade} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="eyebrow">{t('grade.label', { n: p.grade })} · <span className="tnum">{t('packs.items', { n: items.length })}</span>{mins > 0 && <> · <span className="tnum">{mins} {t('common.minutes')}</span></>}</p>
                    <h2 className="mt-0.5 line-clamp-2 text-xl font-semibold text-navy">{p.title}</h2>
                    {p.note && <p className="mt-1 line-clamp-2 text-sm text-navy-500">{p.note}</p>}
                  </div>
                </div>
                <ol className="mt-4 space-y-1.5">
                  {items.slice(0, 6).map((r, i) => (
                    <li key={r.id} className="flex items-center gap-2 text-sm">
                      <span className="tnum w-4 text-right font-crest text-xs font-bold text-navy-300">{i + 1}</span>
                      <span className={`grid h-6 w-6 shrink-0 place-items-center rounded ${TYPE_COLORS[r.type]}`}><TypeIcon type={r.type} size={13} /></span>
                      <span className="min-w-0 flex-1 truncate text-navy-700">{tr(r.title)}</span>
                    </li>
                  ))}
                  {items.length > 6 && <li className="pl-6 text-xs text-navy-500">+{items.length - 6}</li>}
                  {items.length === 0 && <li className="text-sm italic text-navy-300">{t('packs.emptyItems')}</li>}
                </ol>
                <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
                  <button className="btn-primary" disabled={items.length === 0} onClick={() => startPack(p.id)}><Play size={16} />{t('packs.start')}</button>
                  <button className="btn-outline" onClick={() => setPackDialog({ mode: 'edit', packId: p.id })}><Pencil size={15} />{t('common.edit')}</button>
                  <button className="ml-auto rounded-lg p-2 text-navy-500 hover:bg-red-50 hover:text-red-700" onClick={() => requestDeletePack(p)} title={t('common.delete')} aria-label={`${t('common.delete')}: ${p.title}`}><Trash2 size={16} /></button>
                </div>
                {p.lastUsed && <p className="mt-2 flex items-center gap-1 text-[11px] text-navy-500"><CalendarClock size={12} />{t('packs.lastUsed')}: <span className="tnum">{formatWhen(p.lastUsed, t)}</span></p>}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
