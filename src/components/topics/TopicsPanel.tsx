import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowUp, BookOpen, ChevronRight, FolderPlus, Languages, Link2, ListPlus, Pencil, Plus, Trash2 } from 'lucide-react';
import { booksFor, GAME_KINDS, RESOURCE_TYPES, type Book, type BookEntry, type Grade, type Lang, type Resource, type ResourceType, type TopicEntry } from '@/data/types';
import { useBooks } from '@/context/books';
import { GAME_META } from '@/data/gameMeta';
import type { GameKind } from '@/data/types';
import { looseMaterials, trackOfBook } from '@/data/subjects';
import { visibleIn } from '@/lib/langFilter';
import Modal from '../Modal';
import { missingLangs, pick } from '@/data/topicList';
import { useI18n } from '@/i18n';
import { useAuth } from '@/auth/AuthContext';
import { useStore } from '@/context/store';
import { useDialog } from '@/context/dialog';
import { useTopics } from '@/context/topics';
import ResourceCard, { EmptyState } from '../ResourceCard';
import TypeIcon from '../TypeIcon';
import TopicEditor from './TopicEditor';
import BookOpening from '../books/BookOpening';

const loadReader = () => import('../books/BookReader');
const BookReader = lazy(loadReader);

/**
 * Get the reader ready in the background: its code (+ pdf.js) and, given a book, the open document and the
 * topic's page — so the page badge opens the book almost at once. Never blocks the UI; failures are ignored.
 */
function prepareBook(textbook?: BookEntry, pdfPage?: number) {
  void loadReader().catch(() => {});
  if (textbook) void import('@/lib/bookDoc').then((m) => m.warmBook(textbook, pdfPage)).catch(() => {});
}
const idle = (fn: () => void, ms: number) => {
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
  let idleId: number | undefined;
  const timer = window.setTimeout(() => { idleId = w.requestIdleCallback ? w.requestIdleCallback(fn, { timeout: 2000 }) : (fn(), undefined); }, ms);
  return () => { window.clearTimeout(timer); if (idleId !== undefined) w.cancelIdleCallback?.(idleId); };
};

/** the reader frame shown the very moment a page badge is pressed, while the reader's code is still loading */
function ReaderLoading({ book, n, onClose }: { book: BookEntry; n: number; onClose: () => void }) {
  return (
    <Modal title={book.title} onClose={onClose} size="xl">
      <div className="p-3 sm:p-4"><div className="relative h-[calc(100vh-230px)] min-h-[50vh] rounded-xl bg-[#1A1612]"><BookOpening n={n} /></div></div>
    </Modal>
  );
}
const LANG_ORDER: Lang[] = ['kaa', 'uz', 'ru'];

/** the textbook a topic's page badge opens: this subject's first book in the active language, else in another language */
function useTextbook(grade: Grade, book: Book) {
  const { list } = useBooks();
  const { lang } = useI18n();
  return list(grade, book, lang)[0] ?? LANG_ORDER.map((l) => list(grade, book, l)[0]).find(Boolean);
}

/**
 * "14-b." next to a topic: opens the textbook right on that page (pageOffset covers an unnumbered cover / intro).
 * Shown only when the topic has a page; without an uploaded textbook it is shown muted and explains why.
 */
function PageBadge({ topic, textbook, onOpen, size = 'md' }: { topic: TopicEntry; textbook?: BookEntry; onOpen: (b: BookEntry, pdfPage: number, printed: number) => void; size?: 'md' | 'lg' }) {
  const { t } = useI18n();
  const { toast } = useDialog();
  if (!topic.bookPage) return null;
  const n = topic.bookPage;
  const label = textbook ? t('topics.openPage', { n }) : t('topics.noBook');
  return (
    <button type="button" title={label} aria-label={`${t('topics.openPage', { n })}${textbook ? '' : ` — ${t('topics.noBook')}`}`} data-page-badge={n} data-has-book={textbook ? '1' : '0'}
      onPointerEnter={() => { if (textbook) prepareBook(textbook, n + (textbook.pageOffset ?? 0)); }}
      onFocus={() => { if (textbook) prepareBook(textbook, n + (textbook.pageOffset ?? 0)); }}
      onClick={(e) => { e.stopPropagation(); if (textbook) onOpen(textbook, n + (textbook.pageOffset ?? 0), n); else toast(t('topics.noBook'), 'error'); }}
      className={`tnum inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze ${size === 'lg' ? 'min-h-[40px] px-3.5 text-sm' : 'min-h-[36px] px-3 text-[13px]'} ${textbook ? 'border-bronze/50 bg-bronze-pale text-bronze-dark hover:border-bronze hover:bg-bronze hover:text-white' : 'border-parchment-300 bg-parchment-100 text-navy-300'}`}>
      <BookOpen size={size === 'lg' ? 16 : 14} />{t('topics.pageBadge', { n })}
    </button>
  );
}

/** games in catalog order (category → game), so they read like a menu */
const byCatalog = (list: Resource[]) => {
  const rank = (k?: string) => { const i = GAME_KINDS.indexOf(k as (typeof GAME_KINDS)[number]); return i < 0 ? 999 : i; };
  return [...list].sort((a, b) => (a.type === 'game' && b.type === 'game' ? rank(a.game) - rank(b.game) : 0));
};

export interface TopicsNav {
  book: Book; setBook: (b: Book | null) => void;
  topicId: string | null; setTopicId: (id: string | null) => void;
  type: ResourceType | 'all'; setType: (t: ResourceType | 'all') => void;
}

/** A subject of a grade: its ordered topics (+ general materials) → a topic with its materials by type. */
export default function TopicsPanel({ grade, nav }: { grade: Grade; nav: TopicsNav }) {
  const { t, lang } = useI18n();
  const { canManage } = useAuth();
  const { resources: all, visible } = useStore();
  // admins can still reach other-language materials of a topic (to manage them); readers never see them
  const resources = canManage ? all : visible;
  const { topicsOf, byId, moveTopic, deleteTopic } = useTopics();
  const [editing, setEditing] = useState<{ topic?: TopicEntry } | null>(null);
  const books = booksFor(grade);
  const book = books.includes(nav.book) ? nav.book : books[0];
  const list = topicsOf(grade, book);
  const gradeMaterials = useMemo(() => resources.filter((r) => r.grade === grade && r.topicId), [resources, grade]);
  const ofTopic = (id: string) => gradeMaterials.filter((r) => r.topicId === id);
  const topic = nav.topicId ? byId(nav.topicId) : undefined;
  // materials of this subject without a topic (grade games, final tests, older uploads)
  const topicIds = useMemo(() => new Set(topicsOf(grade).map((x) => x.id)), [topicsOf, grade]);
  const loose = useMemo(() => byCatalog(looseMaterials(resources, grade, book, topicIds).filter((r) => visibleIn(r, lang))), [resources, grade, book, topicIds, lang]);

  const editor = editing && <TopicEditor initial={editing.topic} defaults={{ grade, book }} onClose={() => setEditing(null)} />;
  const textbook = useTextbook(grade, topic?.book ?? book);
  const [reading, setReading] = useState<{ book: BookEntry; page: number; printed: number } | null>(null);
  const openPage = (b: BookEntry, page: number, printed: number) => setReading({ book: b, page, printed });
  const close = () => setReading(null);
  const reader = reading && (
    <Suspense fallback={<ReaderLoading book={reading.book} n={reading.printed} onClose={close} />}>
      <BookReader key={`${reading.book.id}:${reading.page}`} book={reading.book} initialPage={reading.page} label={reading.printed} onClose={close} />
    </Suspense>
  );
  // on a topic with a textbook page: quietly prepare the reader + book + that page once the screen is idle
  const warmPage = topic?.bookPage && textbook ? topic.bookPage + (textbook.pageOffset ?? 0) : 0;
  useEffect(() => {
    if (warmPage && textbook) return idle(() => prepareBook(textbook, warmPage), 700);
    if (textbook && list.some((x) => x.bookPage)) return idle(() => prepareBook(), 1500); // list: only the reader code
    return undefined;
  }, [textbook?.id, textbook?.file.parts.join('|'), warmPage]); // eslint-disable-line react-hooks/exhaustive-deps

  if (topic && topic.grade === grade) {
    return <>{editor}{reader}<TopicView topic={topic} materials={ofTopic(topic.id)} nav={nav} onEdit={() => setEditing({ topic })}
      pageBadge={<PageBadge topic={topic} textbook={textbook} onOpen={openPage} size="lg" />} /></>;
  }

  return (
    <div data-topics-list>
      {editor}{reader}
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn-ghost -ml-2 !px-2" onClick={() => nav.setBook(null)} data-back-subjects><ArrowLeft size={16} />{t('subject.back')}</button>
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
            const mats = ofTopic(tp.id).filter((r) => visibleIn(r, lang));
            const miss = missingLangs(tp.title);
            return (
              <li key={tp.id} className="card flex items-stretch gap-0 overflow-hidden transition hover:shadow-lift" data-topic={tp.id}>
                <div className="flex min-w-0 flex-1 flex-col">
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
                {/* phones: the page badge gets its own row under the title, so the title keeps the full width */}
                {tp.bookPage ? <div className="-mt-1 pb-3 pl-[60px] sm:hidden"><PageBadge topic={tp} textbook={textbook} onOpen={openPage} /></div> : null}
                </div>
                {tp.bookPage ? <div className="hidden shrink-0 items-start pr-3 pt-4 sm:flex"><PageBadge topic={tp} textbook={textbook} onOpen={openPage} /></div> : null}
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
      {loose.length > 0 && <LooseSection grade={grade} book={book} items={loose} />}
    </div>
  );
}

/** General materials of a subject: grade games, final tests and anything not attached to a topic yet. */
function LooseSection({ grade, book, items }: { grade: Grade; book: Book; items: Resource[] }) {
  const { t, tr } = useI18n();
  const { canManage } = useAuth();
  const [type, setType] = useState<ResourceType | 'all'>('all');
  const [cat, setCat] = useState<GameKind | ''>('');
  const [attaching, setAttaching] = useState<Resource | null>(null);
  const types = RESOURCE_TYPES.filter((ty) => items.some((r) => r.type === ty));
  const shown = items.filter((r) => (type === 'all' || r.type === type) && (r.type !== 'game' || !cat || r.game === cat));
  const games = items.filter((r) => r.type === 'game');
  return (
    <section className="mt-10" data-loose={book}>
      {attaching && <AttachDialog r={attaching} grade={grade} book={book} onClose={() => setAttaching(null)} />}
      <div className="flex items-center gap-2">
        <h2 className="font-display text-2xl font-semibold text-navy">{t('topics.loose')}</h2>
        <span className="tnum rounded-full bg-parchment-200 px-2 text-xs text-navy-500">{items.length}</span>
      </div>
      <p className="mt-1 text-sm text-navy-500">{t('topics.looseHint')}</p>
      <div className="mt-3 flex flex-wrap gap-1.5" role="radiogroup" aria-label={t('topics.types')}>
        {(['all', ...types] as const).map((ty) => (
          <button key={ty} role="radio" aria-checked={type === ty} onClick={() => setType(ty)} data-loose-type={ty}
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition ${type === ty ? 'border-navy bg-navy text-parchment' : 'border-parchment-400 bg-parchment-50 text-navy hover:border-bronze'}`}>
            {ty !== 'all' && <TypeIcon type={ty} size={15} />}{ty === 'all' ? t('topics.allTypes') : t(`tabs.${ty}`)}
            <span className={`tnum rounded-full px-1.5 text-xs ${type === ty ? 'bg-bronze text-white' : 'bg-parchment-200'}`}>{ty === 'all' ? items.length : items.filter((r) => r.type === ty).length}</span>
          </button>
        ))}
      </div>
      {(type === 'game' || (type === 'all' && games.length > 0)) && games.length > 3 && (
        <div className="mt-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label={t('contest.allGames')}>
          {(['', ...GAME_META.map((g) => g.kind).filter((k) => games.some((r) => r.game === k))] as const).map((c) => (
            <button key={c || 'all'} role="radio" aria-checked={cat === c} onClick={() => setCat(c)}
              className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition ${cat === c ? 'border-bronze bg-bronze-pale text-bronze-dark' : 'border-parchment-300 text-navy-500 hover:border-bronze'}`}>
              {c ? tr(GAME_META.find((g) => g.kind === c)!.title) : t('contest.allGames')}
            </button>
          ))}
        </div>
      )}
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {shown.map((r) => (
          <div key={r.id} className="flex min-w-0 flex-col">
            <ResourceCard r={r} />
            {canManage && <button className="btn-ghost mt-1 self-start !px-2 !py-1 text-xs" onClick={() => setAttaching(r)} data-attach={r.id}><Link2 size={13} />{t('topics.attach')}</button>}
          </div>
        ))}
      </div>
    </section>
  );
}

/** Admin: put a topic-less material under a topic of its grade. */
function AttachDialog({ r, grade, book, onClose }: { r: Resource; grade: Grade; book: Book; onClose: () => void }) {
  const { t, tr, lang } = useI18n();
  const { saveResource } = useStore();
  const { topicsOf } = useTopics();
  const { toast } = useDialog();
  const groups = booksFor(grade).map((b) => ({ b, list: topicsOf(grade, b) })).filter((g) => g.list.length > 0);
  const [id, setId] = useState(() => topicsOf(grade, book)[0]?.id ?? groups[0]?.list[0]?.id ?? '');
  const save = () => {
    if (!id) return;
    saveResource({ ...r, topicId: id, ...(r.builtin ? { edited: true } : {}) });
    toast(t('topics.attachDone'));
    onClose();
  };
  return (
    <Modal size="md" title={t('topics.attach')} onClose={onClose}>
      <div className="p-5" data-attach-dialog>
        <p className="text-sm text-navy-500">{t('topics.attachTitle', { name: tr(r.title) })}</p>
        {groups.length === 0 ? <p className="mt-3 text-sm text-navy-500">{t('topics.emptyAdmin')}</p> : (
          <select className="input mt-3" value={id} onChange={(e) => setId(e.target.value)} aria-label={t('topics.chooseTopic')}>
            {groups.map((g) => (
              <optgroup key={g.b} label={t(`topics.book_${g.b}`)}>
                {g.list.map((x, i) => <option key={x.id} value={x.id}>{i + 1}. {pick(x.title, lang)}</option>)}
              </optgroup>
            ))}
          </select>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn-ghost" onClick={onClose}>{t('common.cancel')}</button>
          <button className="btn-primary" onClick={save} disabled={!id}><Link2 size={15} />{t('topics.attachSave')}</button>
        </div>
      </div>
    </Modal>
  );
}

function TopicView({ topic, materials, nav, onEdit, pageBadge }: { topic: TopicEntry; materials: Resource[]; nav: TopicsNav; onEdit: () => void; pageBadge?: React.ReactNode }) {
  const { t, lang } = useI18n();
  const { canManage } = useAuth();
  const { startNew, savePack } = useStore();
  const { toast } = useDialog();
  const navigate = useNavigate();
  const [otherLangs, setOtherLangs] = useState(false);
  // materials in the active language (or for all languages); others on request
  // only this topic's materials in the site language — games included; no other topic, grade or language
  const inLang = materials.filter((r) => visibleIn(r, lang));
  const hidden = materials.length - inLang.length;
  const shown = otherLangs && canManage ? materials : inLang;
  const count = (ty: ResourceType) => shown.filter((r) => r.type === ty).length;
  const types = nav.type === 'all' ? RESOURCE_TYPES : [nav.type];

  const makePack = () => {
    const now = Date.now();
    const items = RESOURCE_TYPES.flatMap((ty) => shown.filter((r) => r.type === ty).map((r) => r.id));
    savePack({ id: `pack-${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`, title: pick(topic.title, lang), grade: topic.grade, items, createdAt: now, updatedAt: now });
    toast(t('topics.packCreated', { n: items.length }));
    navigate('/packs');
  };
  const add = (ty: ResourceType) => startNew({ grade: topic.grade, type: ty, topicId: topic.id, track: trackOfBook(topic.grade, topic.book), ...(ty === 'game' ? { game: 'duel' as const } : {}) });

  return (
    <div data-topic-view={topic.id}>
      <button className="btn-ghost -ml-2 !px-2" onClick={() => nav.setTopicId(null)} data-back-topics><ArrowLeft size={16} />{t('topics.allTopics')}</button>
      <header className="frame mt-2 p-4 sm:p-5">
        <p className="kicker">{t(`topics.book_${topic.book}`)} · {t('topics.topicN', { n: topic.position + 1 })}</p>
        <h2 className="mt-1 font-display text-3xl font-semibold text-navy" data-topic-title>{pick(topic.title, lang)}</h2>
        {pick(topic.description, lang) && <p className="mt-1 text-navy-500">{pick(topic.description, lang)}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {pageBadge}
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
      {canManage && hidden > 0 && (
        <label className="mt-2 flex w-fit cursor-pointer items-center gap-2 text-sm text-navy-500">
          <input type="checkbox" className="accent-bronze" checked={otherLangs} onChange={(e) => setOtherLangs(e.target.checked)} data-other-langs />
          {t('topics.otherLangs', { n: hidden })}
        </label>
      )}

      <div className="mt-4 space-y-7">
        {types.map((ty) => {
          const items = shown.filter((r) => r.type === ty);
          // admins always see the lesson-plan and slides sections, so ready files can be uploaded right into the topic
          if (nav.type === 'all' && items.length === 0 && !(canManage && (ty === 'lesson' || ty === 'slides'))) return null;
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
                : <EmptyState title={t('topics.noneInLang')} hint={`${t(`tabs.${ty}`)} · ${canManage ? t('topics.addHint') : t('topics.noneInLangHint')}`} />}
            </section>
          );
        })}
        {nav.type === 'all' && shown.length === 0 && (
          <EmptyState title={t('topics.noneInLang')} hint={canManage ? t('topics.addHint') : t('topics.noneInLangHint')} />
        )}
        {nav.type === 'all' && shown.length > 0 && RESOURCE_TYPES.some((ty) => count(ty) === 0) && (
          <p className="text-sm text-navy-500" data-topic-missing>
            {t('topics.notYet')}: {RESOURCE_TYPES.filter((ty) => count(ty) === 0).map((ty) => t(`tabs.${ty}`)).join(', ')}
          </p>
        )}
      </div>
    </div>
  );
}
