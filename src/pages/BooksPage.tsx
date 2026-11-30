import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronRight, Library } from 'lucide-react';
import { booksFor, GRADES, type Book, type Grade, type Lang } from '@/data/types';
import { useI18n } from '@/i18n';
import { useBooks } from '@/context/books';
import Crest from '@/components/Crest';
import BooksPanel from '@/components/books/BooksPanel';

/** Last grade page the teacher opened (pre-selected here). */
export const LAST_GRADE_KEY = 'tarixnoma.lastGrade';
const lastGrade = (): Grade | null => {
  try { const g = Number(localStorage.getItem(LAST_GRADE_KEY)); return GRADES.includes(g as Grade) ? (g as Grade) : null; } catch { return null; }
};

/**
 * "Sabaqlıqlar / Darsliklar": PDF textbooks for all grades — grade → textbook → language list.
 * State lives in the URL (?grade=&book=&blang=) so links can be shared and old `tab=books` links land here.
 */
export default function BooksPage() {
  const { t, lang } = useI18n();
  const { count } = useBooks();
  const [params, setParams] = useSearchParams();
  const pGrade = Number(params.get('grade'));
  const grade = (GRADES.includes(pGrade as Grade) ? pGrade : lastGrade() ?? 5) as Grade;
  const pBook = params.get('book') as Book | null;
  const pLang = params.get('blang') as Lang | null;
  const nav = {
    book: (pBook && booksFor(grade).includes(pBook) ? pBook : booksFor(grade)[0]) as Book,
    // the list follows the interface language unless another list was chosen
    lang: (pLang && ['kaa', 'uz', 'ru'].includes(pLang) ? pLang : lang) as Lang,
    setBook: (b: Book) => setParams((cur) => { const n = new URLSearchParams(cur); n.set('grade', String(grade)); n.set('book', b); return n; }, { replace: true }),
    setLang: (l: Lang) => setParams((cur) => { const n = new URLSearchParams(cur); n.set('grade', String(grade)); n.set('blang', l); return n; }, { replace: true }),
    show: (b: Book, l: Lang) => setParams((cur) => { const n = new URLSearchParams(cur); n.set('grade', String(grade)); n.set('book', b); n.set('blang', l); return n; }, { replace: true }),
  };
  const pickGrade = (g: Grade) => setParams((cur) => {
    const n = new URLSearchParams(cur); n.set('grade', String(g));
    if (!booksFor(g).includes(n.get('book') as Book)) n.delete('book');
    return n;
  }, { replace: true });
  useEffect(() => { try { localStorage.setItem(LAST_GRADE_KEY, String(grade)); } catch { /* ignore */ } }, [grade]);

  return (
    <div className="space-y-6" data-books-page>
      <header className="frame flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:p-8">
        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-navy text-bronze-light shadow-lift"><Library size={30} /></span>
        <div className="flex-1">
          <p className="kicker">{t('books.kicker')}</p>
          <h1 className="mt-1 text-4xl font-semibold text-navy">{t('books.pageTitle')}</h1>
          <p className="mt-1 text-navy-500">{t('books.pageIntro')}</p>
        </div>
      </header>

      <section aria-label={t('books.chooseGrade')}>
        <p className="label">{t('books.chooseGrade')}</p>
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="radiogroup" aria-label={t('books.chooseGrade')}>
          {GRADES.map((g) => (
            <button key={g} role="radio" aria-checked={grade === g} onClick={() => pickGrade(g)} data-books-grade={g}
              className={`flex shrink-0 items-center gap-2 rounded-xl border-2 px-3 py-2 text-sm font-semibold transition ${grade === g ? 'border-navy bg-navy text-parchment shadow' : 'border-parchment-300 bg-parchment-50 text-navy hover:border-bronze'}`}>
              <Crest grade={g} size={26} />{t('grade.label', { n: g })}
              <span className={`tnum rounded-full px-1.5 text-xs ${grade === g ? 'bg-bronze text-white' : 'bg-parchment-200 text-navy-500'}`}>{count(g, undefined, nav.lang)}</span>
            </button>
          ))}
        </div>
        <Link to={`/grade/${grade}`} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-bronze-dark hover:underline">{t('books.toGrade', { n: grade })}<ChevronRight size={14} /></Link>
      </section>

      <BooksPanel key={grade} grade={grade} nav={nav} />
    </div>
  );
}
