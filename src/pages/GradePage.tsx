import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/auth/AuthContext';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { ChevronRight, Dices, Globe2, Landmark, Layers, Plus, Search } from 'lucide-react';
import { useI18n } from '@/i18n';
import { useStore } from '@/context/store';
import { GAME_KINDS, GRADES, RESOURCE_TYPES, hasTracks, type Grade, type ResourceType, type Track } from '@/data/types';
import { CATEGORY_LABEL, GAME_CATEGORIES, META, type GameCategory } from '@/data/gameMeta';
import { TOPICS } from '@/data/topics';
import { haystack, matchesTrack, normalize } from '@/data/resources';
import Crest from '@/components/Crest';
import { GRADE_THEMES, MOTIF_PATHS } from '@/data/gradeThemes';
import ResourceCard, { EmptyState } from '@/components/ResourceCard';
import TypeIcon from '@/components/TypeIcon';

export default function GradePage() {
  const { grade: gParam } = useParams();
  const grade = Number(gParam) as Grade;
  const { t, tr } = useI18n();
  const { resources, startNew, openDraw, classes } = useStore();
  const { canManage } = useAuth();
  const roster = classes.filter((c) => c.grade === grade).reduce((n, c) => n + c.students.length, 0);
  const [params, setParams] = useSearchParams();
  const tab = (RESOURCE_TYPES.includes(params.get('tab') as ResourceType) ? params.get('tab') : 'lesson') as ResourceType;
  const trackParam = params.get('track');
  const track: Track | 'all' = hasTracks(grade) && (trackParam === 'uzbekistan' || trackParam === 'world') ? trackParam : 'all';
  const [q, setQ] = useState('');
  const [topic, setTopic] = useState('');
  const [cat, setCat] = useState<GameCategory | ''>('');
  // filters belong to one grade: reset them when the grade changes
  useEffect(() => { setCat(''); setTopic(''); }, [grade]);

  const setParam = (k: string, v: string | null) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v); else next.delete(k);
    setParams(next, { replace: true });
  };

  const gradeResources = useMemo(() => resources.filter((r) => r.grade === grade && matchesTrack(r, track)), [resources, grade, track]);
  const topics = TOPICS.filter((x) => x.grade === grade && (track === 'all' || x.track === track));
  const list = useMemo(() => {
    const nq = normalize(q.trim());
    const out = gradeResources.filter((r) => r.type === tab && (!topic || r.topicId === topic) && (!nq || haystack(r).includes(nq))
      && (tab !== 'game' || !cat || (r.game && META[r.game]?.cat === cat)));
    // games: catalog order (category → game), so the 30 games read like a menu
    if (tab === 'game') {
      const rank = (k?: string) => { const i = GAME_KINDS.indexOf(k as (typeof GAME_KINDS)[number]); return i < 0 ? 999 : i; };
      out.sort((a, b) => rank(a.game) - rank(b.game));
    }
    return out;
  }, [gradeResources, tab, topic, q, cat]);
  const gameCount = (c: GameCategory | '') => gradeResources.filter((r) => r.type === 'game' && (!c || (r.game && META[r.game]?.cat === c))).length;

  if (!GRADES.includes(grade)) return <Navigate to="/" replace />;

  const trackOpts: { id: Track | 'all'; icon: typeof Layers }[] = [
    { id: 'all', icon: Layers }, { id: 'uzbekistan', icon: Landmark }, { id: 'world', icon: Globe2 },
  ];

  return (
    <div>
      {/* breadcrumb */}
      <nav className="mb-4 flex items-center gap-1 text-sm text-navy-500">
        <Link to="/" className="hover:text-bronze">{t('nav.home')}</Link><ChevronRight size={14} /><span className="text-navy">{t('grade.label', { n: grade })}</span>
      </nav>

      {/* header */}
      <header className="frame relative flex flex-col gap-5 overflow-hidden p-5 sm:flex-row sm:items-center sm:p-7">
        <div className="pointer-events-none absolute inset-y-0 left-0 w-1.5" style={{ background: GRADE_THEMES[grade].accent }} />
        <svg className="pointer-events-none absolute -right-6 -top-6 h-44 w-44 opacity-[.07]" viewBox="0 0 24 24" fill="none" stroke={GRADE_THEMES[grade].deep} strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={MOTIF_PATHS[GRADE_THEMES[grade].motif]} /></svg>
        <Crest grade={grade} size={68} active />
        <div className="relative flex-1">
          <p className="kicker" style={{ color: GRADE_THEMES[grade].accent }}>{t(`gradeEra.${grade}`)} · <span className="tnum">{tr(GRADE_THEMES[grade].span)}</span></p>
          <h1 className="mt-1 text-4xl font-semibold text-navy sm:text-5xl">{t('grade.label', { n: grade })}</h1>
          <p className="tnum mt-1 text-sm text-navy-500">{t('grade.materials', { n: gradeResources.length })} · {topics.length} {t('search.topic').toLowerCase()}</p>
          <button className="mt-3 inline-flex items-center gap-2 rounded-lg border border-bronze/40 bg-bronze-pale px-3 py-1.5 text-sm font-semibold text-bronze-dark hover:border-bronze" onClick={() => openDraw(grade)}>
            <Dices size={16} />{t('draw.title')}<span className="rounded-full bg-white/70 px-1.5 text-xs">{t('draw.studentsCount', { n: roster })}</span>
          </button>
        </div>
        {hasTracks(grade) && (
          <div className="flex flex-wrap rounded-xl border border-parchment-300 bg-parchment-100 p-1" role="radiogroup" aria-label={t('upload.track')}>
            {trackOpts.map(({ id, icon: I }) => (
              <button key={id} role="radio" aria-checked={track === id} onClick={() => { setParam('track', id === 'all' ? null : id); setTopic(''); }}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition ${track === id ? 'bg-navy text-parchment shadow' : 'text-navy-500 hover:text-navy'}`}>
                <I size={16} />{t(`track.${id}`)}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* tabs */}
      <div className="no-scrollbar -mx-4 mt-6 overflow-x-auto px-4">
        <div className="flex min-w-max gap-1 border-b-2 border-parchment-300" role="tablist">
          {RESOURCE_TYPES.map((type) => {
            const n = gradeResources.filter((r) => r.type === type).length;
            const active = tab === type;
            return (
              <button key={type} role="tab" aria-selected={active} onClick={() => setParam('tab', type)}
                className={`-mb-0.5 flex items-center gap-2 rounded-t-lg border-b-2 px-4 py-2.5 text-sm font-semibold transition ${active ? 'border-bronze bg-parchment-50 text-bronze-dark' : 'border-transparent text-navy-500 hover:text-navy'}`}>
                <TypeIcon type={type} size={17} />{t(`tabs.${type}`)}
                <span className={`rounded-full px-1.5 text-[11px] ${active ? 'bg-bronze text-white' : 'bg-parchment-200 text-navy-500'}`}>{n}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* filters */}
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-navy-300" />
          <input className="input pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('search.inGrade')} aria-label={t('search.inGrade')} />
        </div>
        {tab !== 'game' && (
          <select className="input sm:w-72" value={topic} onChange={(e) => setTopic(e.target.value)} aria-label={t('search.topic')}>
            <option value="">{t('search.allTopics')}</option>
            {topics.map((x) => <option key={x.id} value={x.id}>{tr(x.title)}</option>)}
          </select>
        )}
        {canManage && <button className="btn-outline shrink-0" onClick={() => startNew({ grade, type: tab, ...(track !== 'all' ? { track } : {}) })}><Plus size={16} />{t('nav.addMaterial')}</button>}
      </div>

      {tab === 'game' && (
        <div className="mt-3 flex flex-wrap gap-1.5" role="radiogroup" aria-label={t('arena.catAll')}>
          {(['', ...GAME_CATEGORIES] as const).map((c) => (
            <button key={c || 'all'} role="radio" aria-checked={cat === c} onClick={() => setCat(c)}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition ${cat === c ? 'border-navy bg-navy text-parchment' : 'border-parchment-400 bg-parchment-50 text-navy hover:border-bronze'}`}>
              {c ? tr(CATEGORY_LABEL[c]) : t('arena.catAll')}<span className={`tnum rounded-full px-1.5 text-xs ${cat === c ? 'bg-bronze text-white' : 'bg-parchment-200'}`}>{gameCount(c)}</span>
            </button>
          ))}
        </div>
      )}

      <div className="mt-5">
        {list.length === 0
          ? <EmptyState title={q || topic ? t('search.empty') : t('common.noItems')} hint={q || topic ? t('search.emptyHint') : t('common.noItemsHint')} />
          : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">{list.map((r) => <ResourceCard key={r.id} r={r} />)}</div>}
      </div>
    </div>
  );
}
