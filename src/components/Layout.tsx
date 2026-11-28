import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Bookmark, Dices, Home, Menu, Plus, Search, X } from 'lucide-react';
import BrandMark from './BrandMark';
import { useI18n } from '@/i18n';
import { useStore } from '@/context/store';
import { GRADES, type Grade, type Lang } from '@/data/types';
import Crest from './Crest';
import MaterialEditor from './editor/MaterialEditor';
import DataMenu from './DataMenu';
import DrawModal from './students/DrawModal';
import ResourceViewer from './viewers/ResourceViewer';

function Logo() {
  const { t } = useI18n();
  return (
    <Link to="/" className="group flex shrink-0 items-center gap-2.5" aria-label={t('app.name')}>
      <BrandMark size={44} className="shrink-0 drop-shadow-md transition-transform duration-300 group-hover:rotate-[-4deg] group-hover:scale-105" />
      <span className="hidden leading-tight sm:block">
        <span className="block font-crest text-lg font-bold tracking-wider text-navy">{t('app.name')}</span>
        <span className="block text-[11px] text-navy-500">{t('app.tagline')}</span>
      </span>
    </Link>
  );
}

export function LangSwitch({ compact = false }: { compact?: boolean }) {
  const { lang, setLang, t } = useI18n();
  const opts: { id: Lang; short: string }[] = [{ id: 'uz', short: 'UZ' }, { id: 'kaa', short: 'QQ' }];
  return (
    <div className="inline-flex rounded-lg border border-parchment-400 bg-parchment-100 p-0.5" role="radiogroup" aria-label={t('lang.label')}>
      {opts.map((o) => (
        <button key={o.id} role="radio" aria-checked={lang === o.id} onClick={() => setLang(o.id)} title={t(`lang.${o.id}`)}
          className={`rounded-md px-2.5 py-1 text-xs font-bold transition ${lang === o.id ? 'bg-navy text-parchment shadow' : 'text-navy-500 hover:text-navy'}`}>
          {compact ? o.short : <><span className="sm:hidden">{o.short}</span><span className="hidden sm:inline">{t(`lang.${o.id}`)}</span></>}
        </button>
      ))}
    </div>
  );
}

function GlobalSearch({ onDone }: { onDone?: () => void }) {
  const { t } = useI18n();
  const nav = useNavigate();
  const loc = useLocation();
  const [q, setQ] = useState(() => new URLSearchParams(loc.search).get('q') ?? '');
  useEffect(() => { if (loc.pathname === '/search') setQ(new URLSearchParams(loc.search).get('q') ?? ''); }, [loc]);
  return (
    <form className="relative w-full" role="search" onSubmit={(e) => { e.preventDefault(); nav(`/search?q=${encodeURIComponent(q.trim())}`); onDone?.(); }}>
      <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-navy-300" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('search.placeholder')} aria-label={t('search.placeholder')}
        className="input !rounded-full !bg-white/90 !py-2.5 pl-10" />
    </form>
  );
}

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useI18n();
  const { bookmarks, openDraw } = useStore();
  const item = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-navy text-parchment shadow' : 'text-navy-700 hover:bg-parchment-200'}`;
  return (
    <nav className="space-y-1" aria-label={t('nav.grades')}>
      <NavLink to="/" end className={item} onClick={onNavigate}><Home size={18} />{t('nav.home')}</NavLink>
      <NavLink to="/bookmarks" className={item} onClick={onNavigate}>
        <Bookmark size={18} />{t('nav.bookmarks')}
        {bookmarks.length > 0 && <span className="ml-auto rounded-full bg-bronze px-2 text-xs font-bold text-white">{bookmarks.length}</span>}
      </NavLink>
      <button className={item({ isActive: false }) + ' w-full'} onClick={() => { onNavigate?.(); openDraw(); }}><Dices size={18} className="text-bronze" />{t('draw.title')}</button>
      <p className="kicker px-3 pb-1 pt-5">{t('nav.grades')}</p>
      {GRADES.map((g) => (
        <NavLink key={g} to={`/grade/${g}`} className={item} onClick={onNavigate}>
          {({ isActive }) => (
            <>
              <Crest grade={g} size={22} active={isActive} />
              <span className="min-w-0">
                <span className="block">{t('grade.label', { n: g })}</span>
                <span className={`block truncate text-[11px] ${isActive ? 'text-parchment/70' : 'text-navy-500'}`}>{t(`gradeEra.${g}`)}</span>
              </span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

export default function Layout({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const { bookmarks, editing, startNew, draw, openDraw, open } = useStore();
  const [drawer, setDrawer] = useState(false);
  const [mobileSearch, setMobileSearch] = useState(false);
  const loc = useLocation();
  const gradeMatch = loc.pathname.match(/^\/grade\/(\d+)/);

  // navigating (e.g. browser Back) closes any open viewer so it never covers the new page
  useEffect(() => { setDrawer(false); open(null); window.scrollTo({ top: 0 }); }, [loc.pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-parchment-300 bg-parchment/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] items-center gap-2 px-4 py-2.5 sm:gap-3 lg:px-6">
          <button className="rounded-lg p-2 text-navy hover:bg-parchment-200 lg:hidden" onClick={() => setDrawer(true)} aria-label={t('nav.menu')}><Menu size={22} /></button>
          <Logo />
          <div className="mx-auto hidden w-full max-w-xl md:block"><GlobalSearch /></div>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2 md:ml-0">
            <button className="rounded-lg p-2 text-navy hover:bg-parchment-200 md:hidden" onClick={() => setMobileSearch((v) => !v)} aria-label={t('search.placeholder')}><Search size={20} /></button>
            <LangSwitch />
            <Link to="/bookmarks" className="relative hidden rounded-lg p-2 text-navy hover:bg-parchment-200 sm:block" title={t('nav.bookmarks')} aria-label={t('nav.bookmarks')}>
              <Bookmark size={20} />
              {bookmarks.length > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-bronze px-1 text-[10px] font-bold text-white">{bookmarks.length}</span>}
            </Link>
            <button className="hidden items-center gap-1.5 rounded-lg border border-bronze/40 bg-bronze-pale px-2.5 py-2 text-sm font-semibold text-bronze-dark transition hover:border-bronze sm:inline-flex"
              onClick={() => openDraw(gradeMatch ? (Number(gradeMatch[1]) as Grade) : undefined)} title={t('draw.title')}>
              <Dices size={18} /><span className="hidden 2xl:inline">{t('draw.title')}</span>
            </button>
            <DataMenu />
            <button className="btn-gold !px-3" onClick={() => startNew(gradeMatch ? { grade: Number(gradeMatch[1]) as Grade } : undefined)} title={t('nav.addMaterial')}>
              <Plus size={18} /><span className="hidden xl:inline">{t('nav.addMaterial')}</span>
            </button>
          </div>
        </div>
        {mobileSearch && <div className="border-t border-parchment-300 px-4 py-2 md:hidden"><GlobalSearch onDone={() => setMobileSearch(false)} /></div>}
        <div className="meander opacity-50" />
      </header>

      <div className="mx-auto flex w-full max-w-[1440px] flex-1">
        <aside className="sticky top-[76px] hidden h-[calc(100vh-76px)] w-64 shrink-0 overflow-y-auto border-r border-parchment-300 p-4 scrollbar-thin lg:block">
          <SidebarNav />
        </aside>
        <main className="min-w-0 flex-1 px-4 py-6 sm:py-8 lg:px-8">{children}</main>
      </div>

      <footer className="mt-8 bg-navy text-parchment/70">
        <div className="meander-light opacity-60" />
        <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-4 py-6 text-sm sm:flex-row sm:items-center sm:justify-between lg:px-6">
          <p className="flex items-center gap-2.5"><BrandMark size={28} simple className="shrink-0" /><span><span className="font-crest font-bold text-bronze-light">{t('app.name')}</span> — {t('app.footer')}</span></p>
          <LangSwitch compact />
        </div>
      </footer>

      {/* Mobile drawer */}
      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-navy-900/50" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] animate-fade-in overflow-y-auto bg-parchment p-4 shadow-lift">
            <div className="mb-4 flex items-center justify-between"><Logo /><button className="rounded-lg p-2 hover:bg-parchment-200" onClick={() => setDrawer(false)} aria-label={t('nav.close')}><X size={20} /></button></div>
            <SidebarNav onNavigate={() => setDrawer(false)} />
          </div>
        </div>
      )}

      <ResourceViewer />
      {draw && <DrawModal key={draw.grade ?? 'all'} />}
      {editing && <MaterialEditor key={editing.mode === 'edit' ? editing.resource.id : 'new'} />}
    </div>
  );
}
