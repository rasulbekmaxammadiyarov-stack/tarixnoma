import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Check, FolderKanban, FolderPlus, Plus, Save, Search, X } from 'lucide-react';
import { useI18n } from '@/i18n';
import { useStore } from '@/context/store';
import { useDialog } from '@/context/dialog';
import { visibleIn } from '@/lib/langFilter';
import { GRADES, RESOURCE_TYPES, type Grade, type LessonPack, type ResourceType } from '@/data/types';
import { haystack, normalize } from '@/data/resources';
import Modal from '../Modal';
import TypeIcon, { TYPE_COLORS } from '../TypeIcon';

const uid = () => `pack-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export default function PackDialog() {
  const { packDialog } = useStore();
  if (!packDialog) return null;
  return packDialog.mode === 'add' ? <AddToPack resourceId={packDialog.resourceId!} /> : <PackEditor packId={packDialog.packId} />;
}

/** Quick "add this material to a pack" chooser. */
function AddToPack({ resourceId }: { resourceId: string }) {
  const { t, tr } = useI18n();
  const { packs, savePack, resources, setPackDialog } = useStore();
  const { toast } = useDialog();
  const r = resources.find((x) => x.id === resourceId);
  const [title, setTitle] = useState('');
  if (!r) return null;
  const sorted = [...packs].sort((a, b) => Number(b.grade === r.grade) - Number(a.grade === r.grade) || b.updatedAt - a.updatedAt);
  const toggle = (p: LessonPack) => {
    const has = p.items.includes(r.id);
    savePack({ ...p, items: has ? p.items.filter((x) => x !== r.id) : [...p.items, r.id], updatedAt: Date.now() });
    toast(has ? t('packs.removedFrom', { name: p.title }) : t('packs.addedTo', { name: p.title }));
  };
  const create = () => {
    const name = title.trim() || `${t('grade.label', { n: r.grade })}: ${tr(r.title)}`;
    savePack({ id: uid(), title: name, grade: r.grade, items: [r.id], createdAt: Date.now(), updatedAt: Date.now() });
    toast(t('packs.addedTo', { name }));
    setPackDialog(null);
  };
  return (
    <Modal z="z-[72]" size="md" onClose={() => setPackDialog(null)} title={<span className="flex items-center gap-2"><FolderPlus size={20} className="text-bronze" />{t('packs.addTitle')}</span>} subtitle={tr(r.title)}>
      <div className="space-y-4 p-4 sm:p-6">
        {sorted.length > 0 && (
          <ul className="space-y-2">
            {sorted.map((p) => {
              const has = p.items.includes(r.id);
              return (
                <li key={p.id}>
                  <button onClick={() => toggle(p)} className={`flex w-full items-center gap-3 rounded-xl border-2 px-3 py-2.5 text-left transition ${has ? 'border-emerald-500 bg-emerald-50' : 'border-parchment-300 bg-parchment-50 hover:border-bronze/60'}`}>
                    <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${has ? 'bg-emerald-600 text-white' : 'bg-parchment-200 text-navy-500'}`}>{has ? <Check size={16} /> : <Plus size={16} />}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-navy">{p.title}</span>
                      <span className="tnum text-xs text-navy-500">{t('grade.label', { n: p.grade })} · {t('packs.items', { n: p.items.length })}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <div className="rounded-xl border border-dashed border-bronze/40 p-3">
          <span className="label">{t('packs.newPack')}</span>
          <div className="flex gap-2">
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={`${t('grade.label', { n: r.grade })}: ${tr(r.title)}`} onKeyDown={(e) => e.key === 'Enter' && create()} />
            <button className="btn-gold shrink-0" onClick={create}><FolderPlus size={16} />{t('packs.create')}</button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

/** Full pack editor: title, grade, note, ordered items and a material picker. */
function PackEditor({ packId }: { packId?: string }) {
  const { t, tr, lang } = useI18n();
  const { packs, savePack, resources, setPackDialog } = useStore();
  const { toast } = useDialog();
  const existing = packs.find((p) => p.id === packId);
  const [draft, setDraft] = useState<LessonPack>(() => existing ?? { id: uid(), title: '', grade: 7, items: [], createdAt: Date.now(), updatedAt: Date.now() });
  const [q, setQ] = useState('');
  const [type, setType] = useState<ResourceType | ''>('');
  const [error, setError] = useState('');

  const byId = useMemo(() => new Map(resources.map((r) => [r.id, r])), [resources]);
  const results = useMemo(() => {
    const nq = normalize(q.trim());
    return resources.filter((r) => visibleIn(r, lang) && r.grade === draft.grade && (!type || r.type === type) && (!nq || haystack(r).includes(nq))).slice(0, 60);
  }, [resources, draft.grade, q, type, lang]);

  const move = (i: number, d: number) => {
    const j = i + d; if (j < 0 || j >= draft.items.length) return;
    const items = [...draft.items]; [items[i], items[j]] = [items[j], items[i]]; setDraft({ ...draft, items });
  };
  const toggle = (id: string) => setDraft((d) => ({ ...d, items: d.items.includes(id) ? d.items.filter((x) => x !== id) : [...d.items, id] }));
  const save = () => {
    if (!draft.title.trim()) { setError(t('packs.titleRequired')); return; }
    savePack({ ...draft, title: draft.title.trim(), updatedAt: Date.now() });
    toast(existing ? t('data.saved') : t('packs.created'));
    setPackDialog(null);
  };

  return (
    <Modal size="xl" onClose={() => setPackDialog(null)}
      title={<span className="flex items-center gap-2"><FolderKanban size={20} className="text-bronze" />{existing ? t('packs.editTitle') : t('packs.newPack')}</span>}
      subtitle={t('packs.subtitle')}>
      <div className="grid gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="space-y-4">
          <label className="block">
            <span className="label">{t('packs.name')} *</span>
            <input className="input font-display !text-lg" value={draft.title} onChange={(e) => { setDraft({ ...draft, title: e.target.value }); setError(''); }} placeholder={t('packs.namePlaceholder')} />
            {error && <span className="mt-1 block text-xs font-medium text-red-600">{error}</span>}
          </label>
          <div className="grid grid-cols-[120px_1fr] gap-3">
            <label className="block">
              <span className="label">{t('upload.grade')}</span>
              <select className="input" value={draft.grade} onChange={(e) => setDraft({ ...draft, grade: Number(e.target.value) as Grade })}>
                {GRADES.map((g) => <option key={g} value={g}>{t('grade.label', { n: g })}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="label">{t('packs.note')}</span>
              <input className="input" value={draft.note ?? ''} onChange={(e) => setDraft({ ...draft, note: e.target.value })} placeholder={t('packs.notePlaceholder')} />
            </label>
          </div>
          <div>
            <span className="label">{t('packs.order')} <span className="tnum ml-1 rounded-full bg-parchment-200 px-1.5 text-navy-500">{draft.items.length}</span></span>
            {draft.items.length === 0 ? <p className="rounded-lg border border-dashed border-parchment-400 p-5 text-center text-sm text-navy-300">{t('packs.emptyItems')}</p> : (
              <ol className="space-y-1.5">
                {draft.items.map((id, i) => {
                  const r = byId.get(id);
                  return (
                    <li key={id} className="flex items-center gap-2 rounded-lg border border-parchment-300 bg-parchment-50 px-2 py-1.5">
                      <span className="tnum w-5 text-right font-crest text-xs font-bold text-navy-500">{i + 1}</span>
                      {r ? <span className={`grid h-6 w-6 shrink-0 place-items-center rounded ${TYPE_COLORS[r.type]}`}><TypeIcon type={r.type} size={13} /></span> : null}
                      <span className={`min-w-0 flex-1 truncate text-sm ${r ? 'text-navy' : 'italic text-navy-300'}`}>{r ? tr(r.title) : t('packs.missing')}</span>
                      <button className="rounded p-1 text-navy-500 hover:bg-parchment-200 disabled:opacity-30" disabled={i === 0} onClick={() => move(i, -1)} aria-label={t('common.moveUp')}><ArrowUp size={14} /></button>
                      <button className="rounded p-1 text-navy-500 hover:bg-parchment-200 disabled:opacity-30" disabled={i === draft.items.length - 1} onClick={() => move(i, 1)} aria-label={t('common.moveDown')}><ArrowDown size={14} /></button>
                      <button className="rounded p-1 text-navy-500 hover:bg-red-50 hover:text-red-600" onClick={() => toggle(id)} aria-label={t('common.remove')}><X size={14} /></button>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </div>
        <div>
          <span className="label">{t('packs.pick', { n: draft.grade })}</span>
          <div className="mb-2 flex gap-2">
            <div className="relative flex-1">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-navy-300" />
              <input className="input pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('search.inGrade')} />
            </div>
            <select className="input !w-auto" value={type} onChange={(e) => setType(e.target.value as ResourceType | '')} aria-label={t('search.type')}>
              <option value="">{t('search.allTypes')}</option>
              {RESOURCE_TYPES.map((x) => <option key={x} value={x}>{t(`tabs.${x}`)}</option>)}
            </select>
          </div>
          <ul className="scrollbar-thin max-h-[48vh] space-y-1 overflow-y-auto pr-1">
            {results.map((r) => {
              const on = draft.items.includes(r.id);
              return (
                <li key={r.id}>
                  <button onClick={() => toggle(r.id)} className={`flex w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left text-sm transition ${on ? 'border-emerald-400 bg-emerald-50' : 'border-transparent hover:border-parchment-300 hover:bg-parchment-100'}`}>
                    <span className={`grid h-6 w-6 shrink-0 place-items-center rounded ${TYPE_COLORS[r.type]}`}><TypeIcon type={r.type} size={13} /></span>
                    <span className="min-w-0 flex-1 truncate text-navy">{tr(r.title)}</span>
                    <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${on ? 'bg-emerald-600 text-white' : 'bg-parchment-200 text-navy-500'}`}>{on ? <Check size={14} /> : <Plus size={14} />}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <div className="sticky bottom-0 flex justify-end gap-2 border-t border-parchment-300 bg-parchment-50/95 px-4 py-3 backdrop-blur sm:px-6">
        <button className="btn-ghost" onClick={() => setPackDialog(null)}>{t('common.cancel')}</button>
        <button className="btn-gold" onClick={save}><Save size={16} />{t('editor.save')}</button>
      </div>
    </Modal>
  );
}
