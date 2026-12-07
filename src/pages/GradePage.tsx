import { useEffect, useMemo } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { BookOpen, ChevronRight, Dices, Globe2, Landmark, Mountain } from 'lucide-react';
import { useI18n } from '@/i18n';
import { useStore } from '@/context/store';
import { GRADES, RESOURCE_TYPES, booksFor, type Book, type Grade, type ResourceType } from '@/data/types';
import { useTopics } from '@/context/topics';
import { pick } from '@/data/topicList';
import { looseMaterials } from '@/data/subjects';
import TopicsPanel, { type TopicsNav } from '@/components/topics/TopicsPanel';
import { LAST_GRADE_KEY } from './BooksPage';
import Crest from '@/components/Crest';
import { GRADE_THEMES, MOTIF_PATHS } from '@/data/gradeThemes';

const BOOK_ICON: Record<Book, typeof Landmark> = { uzbekistan: Landmark, world: Globe2, karakalpakstan: Mountain, general: BookOpen };

/**
 * A grade: first its subjects (Özbekiston tarixi, Jahon tarixi, Qoraqalpoğiston tarixi — grades 5–6: Tarix and
 * Qoraqalpoğiston tarixi), then the chosen subject's topics, then a topic with its lesson plan, slides, video,
 * test and games. State lives in the URL: ?book=…&topic=…&type=…
 */
export default function GradePage() {
  const { grade: gParam } = useParams();
  const grade = Number(gParam) as Grade;
  const { t, tr, lang } = useI18n();
  const { visible: resources, openDraw, classes } = useStore();
  const { topicsOf, byId } = useTopics();
  const [params, setParams] = useSearchParams();
  const books = GRADES.includes(grade) ? booksFor(grade) : [];
  const pBook = params.get('book') as Book | null;
  const book = pBook && books.includes(pBook) ? pBook : null;
  const pType = params.get('type');
  const roster = classes.filter((c) => c.grade === grade).reduce((n, c) => n + c.students.length, 0);
  const gradeTopics = GRADES.includes(grade) ? topicsOf(grade) : [];
  const topicIds = useMemo(() => new Set(gradeTopics.map((x) => x.id)), [gradeTopics]);
  const gradeCount = resources.filter((r) => r.grade === grade).length;

  // materials of a subject: those linked to its topics + its general (topic-less) ones
  const stats = (b: Book) => {
    const ids = new Set(topicsOf(grade, b).map((x) => x.id));
    return { topics: ids.size, materials: resources.filter((r) => r.topicId && ids.has(r.topicId)).length + looseMaterials(resources, grade, b, topicIds).length };
  };

  const nav: TopicsNav = {
    book: book ?? books[0],
    setBook: (b) => setParams((cur) => { const n = new URLSearchParams(cur); if (b) n.set('book', b); else n.delete('book'); n.delete('topic'); n.delete('type'); return n; }),
    topicId: params.get('topic'),
    // one URL update per action (separate updates in the same event would overwrite each other)
    setTopicId: (id) => setParams((cur) => { const n = new URLSearchParams(cur); if (id) n.set('topic', id); else n.delete('topic'); n.delete('type'); return n; }),
    type: (RESOURCE_TYPES.includes(pType as ResourceType) ? pType : 'all') as ResourceType | 'all',
    setType: (ty) => setParams((cur) => { const n = new URLSearchParams(cur); if (ty === 'all') n.delete('type'); else n.set('type', ty); return n; }, { replace: true }),
  };

  // remember the grade (pre-selected on the Darsliklar page)
  useEffect(() => { if (GRADES.includes(grade)) { try { localStorage.setItem(LAST_GRADE_KEY, String(grade)); } catch { /* ignore */ } } }, [grade]);

  if (!GRADES.includes(grade)) return <Navigate to="/" replace />;
  const rawTab = params.get('tab');
  // the textbooks moved to their own page: old `?tab=books` links go there
  if (rawTab === 'books') {
    const q = new URLSearchParams({ grade: String(grade) });
    if (params.get('book')) q.set('book', params.get('book')!);
    if (params.get('blang')) q.set('blang', params.get('blang')!);
    return <Navigate to={`/books?${q}`} replace />;
  }
  // the material tabs are gone: old `?tab=topics|lesson|slides|…` links open the matching subject
  if (rawTab) {
    const q = new URLSearchParams();
    const wanted = (params.get('book') ?? (params.get('track') === 'world' ? 'world' : '')) as Book;
    q.set('book', books.includes(wanted) ? wanted : books[0]);
    if (params.get('topic')) q.set('topic', params.get('topic')!);
    return <Navigate to={`/grade/${grade}?${q}`} replace />;
  }

  const topic = book && nav.topicId ? byId(nav.topicId) : undefined;
  const theme = GRADE_THEMES[grade];

  return (
    <div>
      {/* breadcrumb: Boş sahifa › 8-sinf › Özbekiston tarixi › 3-mavzu */}
      <nav className="mb-4 flex flex-wrap items-center gap-1 text-sm text-navy-500" aria-label="breadcrumb" data-breadcrumb>
        <Link to="/" className="hover:text-bronze">{t('nav.home')}</Link><ChevronRight size={14} />
        {book ? <Link to={`/grade/${grade}`} className="hover:text-bronze">{t('grade.label', { n: grade })}</Link> : <span className="text-navy">{t('grade.label', { n: grade })}</span>}
        {book && <><ChevronRight size={14} />{topic ? <button className="hover:text-bronze" onClick={() => nav.setTopicId(null)}>{t(`topics.book_${book}`)}</button> : <span className="text-navy">{t(`topics.book_${book}`)}</span>}</>}
        {topic && <><ChevronRight size={14} /><span className="max-w-[16rem] truncate text-navy">{pick(topic.title, lang)}</span></>}
      </nav>

      {/* header: full on the subject list, a slim bar once a subject is open (more room for topics) */}
      {book ? (
        <header className="frame relative flex items-center gap-3 overflow-hidden p-3 sm:p-4" data-grade-bar>
          <div className="pointer-events-none absolute inset-y-0 left-0 w-1" style={{ background: theme.accent }} />
          <Crest grade={grade} size={40} active />
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-xl font-semibold leading-tight text-navy sm:text-2xl">{t('grade.label', { n: grade })} · <span className="text-bronze-dark">{t(`topics.book_${book}`)}</span></h1>
            <p className="tnum truncate text-xs text-navy-500">{t(`gradeEra.${grade}`)} · {tr(theme.span)}</p>
          </div>
          <button className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-bronze/40 bg-bronze-pale px-2.5 py-1.5 text-sm font-semibold text-bronze-dark hover:border-bronze" onClick={() => openDraw(grade)} title={t('draw.title')} aria-label={t('draw.title')}>
            <Dices size={16} /><span className="hidden sm:inline">{t('draw.title')}</span>
          </button>
        </header>
      ) : (
      <header className="frame relative flex flex-col gap-5 overflow-hidden p-5 sm:flex-row sm:items-center sm:p-7">
        <div className="pointer-events-none absolute inset-y-0 left-0 w-1.5" style={{ background: theme.accent }} />
        <svg className="pointer-events-none absolute -right-6 -top-6 h-44 w-44 opacity-[.07]" viewBox="0 0 24 24" fill="none" stroke={theme.deep} strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={MOTIF_PATHS[theme.motif]} /></svg>
        <Crest grade={grade} size={68} active />
        <div className="relative flex-1">
          <p className="kicker" style={{ color: theme.accent }}>{t(`gradeEra.${grade}`)} · <span className="tnum">{tr(theme.span)}</span></p>
          <h1 className="mt-1 text-4xl font-semibold text-navy sm:text-5xl">{t('grade.label', { n: grade })}</h1>
          <p className="tnum mt-1 text-sm text-navy-500">{t('grade.materials', { n: gradeCount })} · {t('topics.count', { n: gradeTopics.length })}</p>
          <button className="mt-3 inline-flex items-center gap-2 rounded-lg border border-bronze/40 bg-bronze-pale px-3 py-1.5 text-sm font-semibold text-bronze-dark hover:border-bronze" onClick={() => openDraw(grade)}>
            <Dices size={16} />{t('draw.title')}<span className="rounded-full bg-white/70 px-1.5 text-xs">{t('draw.studentsCount', { n: roster })}</span>
          </button>
        </div>
      </header>
      )}

      {!book ? (
        /* step 1: the grade's subjects */
        <section className="mt-7" data-subjects>
          <h2 className="font-display text-2xl font-semibold text-navy">{t('subject.choose')}</h2>
          <p className="mt-1 text-sm text-navy-500">{t('subject.chooseHint')}</p>
          <div className={`mt-4 grid gap-4 ${books.length === 3 ? 'md:grid-cols-3' : 'sm:grid-cols-2'}`}>
            {books.map((b) => {
              const I = BOOK_ICON[b];
              const s = stats(b);
              return (
                <button key={b} onClick={() => nav.setBook(b)} data-subject={b}
                  className="card group flex flex-col items-start gap-3 p-5 text-left transition hover:-translate-y-0.5 hover:border-bronze/60 hover:shadow-lift">
                  <span className="grid h-12 w-12 place-items-center rounded-xl bg-navy text-bronze-light shadow transition group-hover:scale-105"><I size={24} /></span>
                  <span className="font-display text-xl font-semibold leading-snug text-navy">{t(`topics.book_${b}`)}</span>
                  <span className="tnum text-sm text-navy-500" data-subject-stats>{t('subject.stats', { t: s.topics, m: s.materials })}</span>
                  <span className="mt-auto inline-flex items-center gap-1 text-sm font-semibold text-bronze-dark">{t('subject.open')}<ChevronRight size={15} className="transition group-hover:translate-x-0.5" /></span>
                </button>
              );
            })}
          </div>
        </section>
      ) : (
        <div className="mt-5"><TopicsPanel grade={grade} nav={nav} /></div>
      )}
    </div>
  );
}
