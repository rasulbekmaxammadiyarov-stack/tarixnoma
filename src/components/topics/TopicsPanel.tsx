import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowUp, BookOpen, ChevronRight, FolderPlus, Languages, ListPlus, Pencil, Plus, Trash2 } from 'lucide-react';
import { booksFor, RESOURCE_TYPES, type Book, type Grade, type Resource, type ResourceType, type TopicEntry } from '@/data/types';
import { missingLangs, pick } from '@/data/topicList';
import { useI18n } from '@/i18n';
import { useAuth } from '@/auth/AuthContext';
import { useStore } from '@/context/store';
import { useDialog } from '@/context/dialog';
import { useTopics } from '@/context/topics';
import ResourceCard, { EmptyState } from '../ResourceCard';
import TypeIcon from '../TypeIcon';
import TopicEditor from './TopicEditor';

/** Track used for a new material created from a topic of this textbook. */
const trackFor = (grade: Grade, book: Book) => (grade < 7 ? 'general' : book === 'world' ? 'world' : 'uzbekistan');

export interface TopicsNav {
  book: Book; setBook: (b: Book) => void;
  topicId: string | null; setTopicId: (id: string | null) => void;
  type: ResourceType | 'all'; setType: (t: ResourceType | 'all') => void;
}

/** "Mavzular ro‘yxati" of a grade: textbooks → ordered topics → the topic's materials by type. */
export default function TopicsPanel({ grade, nav }: { grade: Grade; nav: TopicsNav }) {
  const { t, lang } = useI18n();
  const { canManage } = useAuth();
  const { resources } = useStore();
  const { topicsOf, byId, moveTopic, deleteTopic } = useTopics();
  const [editing, setEditing] = useState<{ topic?: TopicEntry } | null>(null);
  const books = booksFor(grade);
  const book = books.includes(nav.book) ? nav.book : books[0];
  const list = topicsOf(grade, book);
  const gradeMaterials = useMemo(() => resources.filter((r) => r.grade === grade && r.topicId), [resources, grade]);
  const ofTopic = (id: string) => gradeMaterials.filter((r) => r.topicId === id);
  const topic = nav.topicId ? byId(nav.topicId) : undefined;

  const editor = editing && <TopicEditor initial={editing.topic} defaults={{ grade, book }} onClose={() => setEditing(null)} />;

  if (topic && topic.grade === grade) {
    return <>{editor}<TopicView topic={topic} materials={ofTopic(topic.id)} nav={nav} onEdit={() => setEditing({ topic })} /></>;
  }

  return (
    <div data-topics-list>
      {editor}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={t('topics.book')}>
          {books.map((b) => (
            <button key={b} role="radio" aria-checked={book === b} onClick={() => nav.setBook(b)} data-book={b}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition ${book === b ? 'border-navy bg-navy text-parchment' : 'border-parchment-400 bg-parchment-50 text-navy hover:border-bronze'}`}>
              <BookOpen size={15} />{t(`topics.book_${b}`)}
              <span className={`tnum rounded-full px-1.5 text-xs ${book === b ? 'bg-bronze text-white' : 'bg-parchment-200'}`}>{topicsOf(grade, b).length}</span>
            </button>
          ))}
        </div>
        <span className="flex-1" />
        {canManage && <button className="btn-gold !py-1.5" onClick={() => setEditing({})} data-add-topic><ListPlus size={16} />{t('topics.add')}</button>}
      </div>

      <h2 className="mt-5 font-display text-2xl font-semibold text-navy">{t('topics.listTitle', { book: t(`topics.book_${book}`) })}</h2>
      {list.length === 0 ? (
        <div className="mt-3"><EmptyState title={t('topics.empty')} hint={canManage ? t('topics.emptyAdmin') : t('topics.emptyHint')} /></div>
      ) : (
        <ol className="mt-3 space-y-2">
          {list.map((tp, i) => {
            const mats = ofTopic(tp.id);
            const miss = missingLangs(tp.title);
            return (
              <li key={tp.id} className="card flex items-stretch gap-0 overflow-hidden transition hover:shadow-lift" data-topic={tp.id}>
                <button className="flex min-w-0 flex-1 items-start gap-3 p-3 text-left sm:p-4" onClick={() => nav.setTopicId(tp.id)}>
                  <span className="tnum grid h-9 w-9 shrink-0 place-items-center rounded-full bg-navy font-crest font-bold text-parchment">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-lg font-semibold leading-snug text-navy">{pick(tp.title, lang)}</span>
                    {pick(tp.description, lang) && <span className="mt-0.5 line-clamp-2 block text-sm text-navy-500">{pick(tp.description, lang)}</span>}
                    <span className="mt-2 flex flex-wrap gap-1.5">
                      {RESOURCE_TYPES.map((ty) => {
                        const n = mats.filter((r) => r.type === ty).length;
                        return n ? <span key={ty} className="chip tnum" title={t(`tabs.${ty}`)}><TypeIcon type={ty} size={12} />{n}</span> : null;
                      })}
                      {mats.length === 0 && <span className="text-xs text-navy-300">{t('topics.noMaterials')}</span>}
                      {canManage && miss.length > 0 && <span className="chip border-amber-300 bg-amber-50 text-amber-800" title={t('topics.missingLangs', { langs: miss.map((l) => t(`files.lang_${l}`)).join(', ') })}><Languages size={11} />{miss.map((l) => (l === 'kaa' ? 'QQ' : l.toUpperCase())).join(' ')} —</span>}
                    </span>
                  </span>
                  <ChevronRight className="mt-2 shrink-0 text-navy-300" size={18} />
                </button>
                {canManage && (
                  <div className="flex shrink-0 flex-col justify-center gap-0.5 border-l border-parchment-300 px-1.5">
                    <button className="rounded p-1 text-navy-500 hover:bg-parchment-200 disabled:opacity-30" disabled={i === 0} onClick={() => moveTopic(tp, -1)} aria-label={t('common.moveUp')} title={t('common.moveUp')}><ArrowUp size={15} /></button>
                    <button className="rounded p-1 text-navy-500 hover:bg-parchment-200 disabled:opacity-30" disabled={i === list.length - 1} onClick={() => moveTopic(tp, 1)} aria-label={t('common.moveDown')} title={t('common.moveDown')}><ArrowDown size={15} /></button>
                    <button className="rounded p-1 text-navy-500 hover:bg-parchment-200" onClick={() => setEditing({ topic: tp })} aria-label={t('common.edit')} title={t('common.edit')}><Pencil size={15} /></button>
                    <button className="rounded p-1 text-navy-500 hover:bg-red-50 hover:text-red-600" onClick={() => void deleteTopic(tp, mats.length)} aria-label={t('common.delete')} title={t('common.delete')}><Trash2 size={15} /></button>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

function TopicView({ topic, materials, nav, onEdit }: { topic: TopicEntry; materials: Resource[]; nav: TopicsNav; onEdit: () => void }) {
  const { t, lang } = useI18n();
  const { canManage } = useAuth();
  const { startNew, savePack } = useStore();
  const { toast } = useDialog();
  const navigate = useNavigate();
  const [otherLangs, setOtherLangs] = useState(false);
  // materials in the active language (or for all languages); others on request
  const inLang = materials.filter((r) => !r.lang || r.lang === lang);
  const hidden = materials.length - inLang.length;
  const shown = otherLangs ? materials : inLang;
  const count = (ty: ResourceType) => shown.filter((r) => r.type === ty).length;
  const types = nav.type === 'all' ? RESOURCE_TYPES : [nav.type];

  const makePack = () => {
    const now = Date.now();
    const items = RESOURCE_TYPES.flatMap((ty) => shown.filter((r) => r.type === ty).map((r) => r.id));
    savePack({ id: `pack-${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`, title: pick(topic.title, lang), grade: topic.grade, items, createdAt: now, updatedAt: now });
    toast(t('topics.packCreated', { n: items.length }));
    navigate('/packs');
  };
  const add = (ty: ResourceType) => startNew({ grade: topic.grade, type: ty, topicId: topic.id, track: trackFor(topic.grade, topic.book), ...(ty === 'game' ? { game: 'whoisright' } : {}) });

  return (
    <div data-topic-view={topic.id}>
      <button className="btn-ghost -ml-2 !px-2" onClick={() => nav.setTopicId(null)} data-back-topics><ArrowLeft size={16} />{t('topics.allTopics')}</button>
      <header className="frame mt-2 p-4 sm:p-5">
        <p className="kicker">{t(`topics.book_${topic.book}`)} · {t('topics.topicN', { n: topic.position + 1 })}</p>
        <h2 className="mt-1 font-display text-3xl font-semibold text-navy" data-topic-title>{pick(topic.title, lang)}</h2>
        {pick(topic.description, lang) && <p className="mt-1 text-navy-500">{pick(topic.description, lang)}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          {shown.length > 0 && <button className="btn-outline !py-1.5" onClick={makePack} data-topic-pack><FolderPlus size={16} />{t('topics.makePack')}</button>}
          {canManage && <button className="btn-ghost !py-1.5" onClick={onEdit}><Pencil size={15} />{t('topics.editTitle')}</button>}
        </div>
      </header>

      <div className="mt-4 flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label={t('topics.types')}>
        {(['all', ...RESOURCE_TYPES] as const).map((ty) => {
          const n = ty === 'all' ? shown.length : count(ty);
          return (
            <button key={ty} role="radio" aria-checked={nav.type === ty} onClick={() => nav.setType(ty)} data-topic-type={ty}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition ${nav.type === ty ? 'border-navy bg-navy text-parchment' : 'border-parchment-400 bg-parchment-50 text-navy hover:border-bronze'}`}>
              {ty !== 'all' && <TypeIcon type={ty} size={15} />}{ty === 'all' ? t('topics.allTypes') : t(`tabs.${ty}`)}
              <span className={`tnum rounded-full px-1.5 text-xs ${nav.type === ty ? 'bg-bronze text-white' : 'bg-parchment-200'}`}>{n}</span>
            </button>
          );
        })}
      </div>
      {hidden > 0 && (
        <label className="mt-2 flex w-fit cursor-pointer items-center gap-2 text-sm text-navy-500">
          <input type="checkbox" className="accent-bronze" checked={otherLangs} onChange={(e) => setOtherLangs(e.target.checked)} data-other-langs />
          {t('topics.otherLangs', { n: hidden })}
        </label>
      )}

      <div className="mt-4 space-y-7">
        {types.map((ty) => {
          const items = shown.filter((r) => r.type === ty);
          if (nav.type === 'all' && items.length === 0) return null;
          return (
            <section key={ty} data-topic-section={ty}>
              <div className="mb-3 flex items-center gap-2">
                <TypeIcon type={ty} size={18} className="text-bronze" />
                <h3 className="font-display text-xl font-semibold text-navy">{t(`tabs.${ty}`)}</h3>
                <span className="tnum rounded-full bg-parchment-200 px-1.5 text-xs text-navy-500">{items.length}</span>
                <span className="flex-1" />
                {nav.type === 'all' && <button className="btn-ghost !px-2 !py-1 text-sm" onClick={() => nav.setType(ty)}>{t('topics.onlyThis')}<ChevronRight size={14} /></button>}
                {canManage && <button className="btn-ghost !px-2 !py-1 text-sm" onClick={() => add(ty)}><Plus size={14} />{t('nav.addMaterial')}</button>}
              </div>
              {items.length > 0
                ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">{items.map((r) => <ResourceCard key={r.id} r={r} />)}</div>
                : <EmptyState title={t('topics.noneOfType', { type: t(`tabs.${ty}`) })} hint={ty === 'game' ? t('topics.gamesHint') : canManage ? t('topics.addHint') : undefined} />}
              {ty === 'game' && items.length === 0 && (
                <Link className="btn-outline mt-3" to={`/grade/${topic.grade}?tab=game`}>{t('topics.gradeGames')}<ChevronRight size={14} /></Link>
              )}
            </section>
          );
        })}
        {nav.type === 'all' && shown.length === 0 && (
          <EmptyState title={t('topics.noMaterials')} hint={canManage ? t('topics.addHint') : t('topics.noMaterialsHint')} />
        )}
        {nav.type === 'all' && shown.length > 0 && RESOURCE_TYPES.some((ty) => count(ty) === 0) && (
          <p className="text-sm text-navy-500" data-topic-missing>
            {t('topics.notYet')}: {RESOURCE_TYPES.filter((ty) => count(ty) === 0).map((ty) => t(`tabs.${ty}`)).join(', ')}
            {RESOURCE_TYPES.filter((ty) => count(ty) === 0).includes('game') && <> · <Link className="font-semibold text-bronze-dark hover:underline" to={`/grade/${topic.grade}?tab=game`}>{t('topics.gradeGames')}</Link></>}
          </p>
        )}
      </div>
    </div>
  );
}
