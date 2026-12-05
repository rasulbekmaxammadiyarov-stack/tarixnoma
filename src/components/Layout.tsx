import { useEffect, useState, type ReactNode } from 'react';
import { useAuth } from '@/auth/AuthContext';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Bookmark, Check, ChevronDown, Copy, Phone, Send, Dices, FolderKanban, Home, Library, Menu, Plus, School, Search, ShieldCheck, Trophy, X } from 'lucide-react';
import { useBooks } from '@/context/books';
import BrandMark from './BrandMark';
import { useI18n } from '@/i18n';
import { useStore } from '@/context/store';
import { GRADES, type Grade } from '@/data/types';
import Crest from './Crest';
import MaterialEditor from './editor/MaterialEditor';
import UserMenu from './auth/UserMenu';
import { ProBadge, SubscriptionBanner } from './subscription/subUi';
import { Skyline } from './heritage/Monuments';
import LangMenu from './LangMenu';
import { ADMIN_PHONE, ADMIN_PHONE_URL, ADMIN_TELEGRAM, ADMIN_TELEGRAM_URL } from '@/config/links';
import SaveStatus from './SaveStatus';
import PackDialog from './packs/PackDialog';
import PackRunBar from './packs/PackRunBar';
import ScoreboardPanel from './score/ScoreboardPanel';
import DrawModal from './students/DrawModal';
import ResourceViewer from './viewers/ResourceViewer';

function Logo() {
  const { t } = useI18n();
  return (
    <Link to="/" className="group flex shrink-0 items-center gap-2.5" aria-label={t('app.name')}>
      <BrandMark size={44} className="transition-transform duration-300 group-hover:scale-105" />
      <span className="hidden leading-tight sm:block">
        <span className="block font-crest text-lg font-bold tracking-wider text-navy">{t('app.name')}</span>
        <span className="block whitespace-nowrap text-[11px] text-navy-500" data-tagline>{t('app.tagline')}</span>
      </span>
    </Link>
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

/** Event the home page's "Sinfni tanlang" sends so the menu's grade list opens too. */
export const OPEN_GRADES_EVENT = 'tarixnoma:open-grades';
const GRADES_OPEN_KEY = 'tarixnoma.nav.gradesOpen';

/**
 * "Sinflar" in the side menu: one row that opens a compact 5–11 picker in place (accordion).
 * The grade being viewed shows next to the title, so the menu stays short on small screens.
 */
function GradesAccordion({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useI18n();
  const loc = useLocation();
  const m = loc.pathname.match(/^\/grade\/(\d+)/);
  const current = m ? Number(m[1]) : null;
  const [open, setOpen] = useState(() => { try { return localStorage.getItem(GRADES_OPEN_KEY) === '1'; } catch { return false; } });
  const set = (v: boolean) => { setOpen(v); try { localStorage.setItem(GRADES_OPEN_KEY, v ? '1' : '0'); } catch { /* ignore */ } };
  useEffect(() => {
    const h = () => set(true);
    window.addEventListener(OPEN_GRADES_EVENT, h);
    return () => window.removeEventListener(OPEN_GRADES_EVENT, h);
  }, []);
  return (
    <div data-nav-grades>
      <button type="button" onClick={() => set(!open)} aria-expanded={open} aria-controls="nav-grades-list" data-nav-grades-toggle
        className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition hover:bg-parchment-200 ${current ? 'bg-navy/5 font-semibold text-navy' : 'text-navy-700'}`}>
        <School size={18} className={current ? 'text-bronze' : ''} />
        <span>{t('nav.grades')}</span>
        {current && <span className="ml-auto whitespace-nowrap rounded-full bg-navy px-2 py-0.5 text-[11px] font-bold text-parchment" data-nav-grades-current>{t('grade.label', { n: current })}</span>}
        <ChevronDown size={16} className={`shrink-0 text-navy-500 transition-transform duration-300 ${current ? '' : 'ml-auto'} ${open ? 'rotate-180' : ''}`} />
      </button>
      <div id="nav-grades-list" className={`grid transition-[grid-template-rows,visibility] duration-300 ease-out motion-reduce:transition-none ${open ? 'visible grid-rows-[1fr]' : 'invisible grid-rows-[0fr]'}`}>
        <div className="overflow-hidden">
          <div className="grid grid-cols-2 gap-1 px-1 pb-1 pt-1.5">
            {GRADES.map((g) => (
              <NavLink key={g} to={`/grade/${g}`} title={t(`gradeEra.${g}`)} data-nav-grade={g}
                onClick={() => { set(false); onNavigate?.(); }}
                className={({ isActive }) => `flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition ${isActive ? 'bg-navy font-semibold text-parchment shadow' : 'text-navy-700 hover:bg-parchment-200'}`}>
                {({ isActive }) => <><Crest grade={g} size={20} active={isActive} /><span className="truncate">{t('grade.label', { n: g })}</span></>}
              </NavLink>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useI18n();
  const { bookmarks, openDraw, openScore, packs } = useStore();
  const { canManage, isAdmin } = useAuth();
  const { books } = useBooks();
  const { lang } = useI18n();
  const bookCount = books.filter((b) => b.lang === lang).length;
  const item = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-navy text-parchment shadow' : 'text-navy-700 hover:bg-parchment-200'}`;
  return (
    <nav className="space-y-1" aria-label={t('nav.menu')}>
      <NavLink to="/" end className={item} onClick={onNavigate}><Home size={18} />{t('nav.home')}</NavLink>
      <GradesAccordion onNavigate={onNavigate} />
      <NavLink to="/bookmarks" className={item} onClick={onNavigate}>
        <Bookmark size={18} />{t('nav.bookmarks')}
        {bookmarks.length > 0 && <span className="ml-auto rounded-full bg-bronze px-2 text-xs font-bold text-white">{bookmarks.length}</span>}
      </NavLink>
      <NavLink to="/packs" className={item} onClick={onNavigate}>
        <FolderKanban size={18} />{t('packs.title')}
        {packs.length > 0 && <span className="tnum ml-auto rounded-full bg-parchment-300/70 px-2 text-xs font-bold text-navy-700">{packs.length}</span>}
      </NavLink>
      <NavLink to="/books" className={item} onClick={onNavigate} data-nav-books>
        <Library size={18} />{t('books.tab')}
        {bookCount > 0 && <span className="tnum ml-auto rounded-full bg-parchment-300/70 px-2 text-xs font-bold text-navy-700">{bookCount}</span>}
      </NavLink>
      {isAdmin && <NavLink to="/admin" className={item} onClick={onNavigate} data-nav-admin><ShieldCheck size={18} />{t('admin.title')}</NavLink>}
      <p className="eyebrow px-3 pb-1 pt-4">{t('tools.classroom')}</p>
      <button className={item({ isActive: false }) + ' w-full'} onClick={() => { onNavigate?.(); openDraw(); }}><Dices size={18} className="text-bronze" />{t('draw.title')}</button>
      <button data-score-opener className={item({ isActive: false }) + ' w-full'} onClick={() => { onNavigate?.(); openScore(); }}><Trophy size={18} className="text-bronze" />{t('score.title')}</button>
      {canManage && <div className="pt-4"><SaveStatus compact /></div>}
    </nav>
  );
}

export default function Layout({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const { bookmarks, editing, startNew, draw, open, packDialog, packRun, score, cloud, resources } = useStore();
  const { canManage } = useAuth();
  const [drawer, setDrawer] = useState(false);
  const [mobileSearch, setMobileSearch] = useState(false);
  const loc = useLocation();
  const gradeMatch = loc.pathname.match(/^\/grade\/(\d+)/);

  // navigating (e.g. browser Back) closes any open viewer so it never covers the new page
  useEffect(() => { setDrawer(false); open(null); window.scrollTo({ top: 0 }); }, [loc.pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex min-h-screen flex-col">
      <header className="print-hide sticky top-0 z-40 border-b border-bronze/15 bg-parchment/85 shadow-[0_1px_0_rgba(255,255,255,.7)_inset,0_6px_20px_-12px_rgba(43,33,24,.25)] backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] items-center gap-2 px-4 py-2.5 sm:gap-3 lg:px-6">
          <button className="rounded-lg p-2 text-navy hover:bg-parchment-200 lg:hidden" onClick={() => setDrawer(true)} aria-label={t('nav.menu')}><Menu size={22} /></button>
          <Logo />
          <div className="mx-auto hidden w-full max-w-xl lg:block"><GlobalSearch /></div>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2 lg:ml-0">
            <button className="rounded-lg p-2 text-navy hover:bg-parchment-200 lg:hidden" onClick={() => setMobileSearch((v) => !v)} aria-label={t('search.placeholder')}><Search size={20} /></button>
            <LangMenu />
            <Link to="/bookmarks" className="relative hidden rounded-lg p-2 text-navy hover:bg-parchment-200 sm:block" title={t('nav.bookmarks')} aria-label={t('nav.bookmarks')}>
              <Bookmark size={20} />
              {bookmarks.length > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-bronze px-1 text-[10px] font-bold text-white">{bookmarks.length}</span>}
            </Link>
            <span className="mx-0.5 hidden h-6 w-px bg-parchment-400 sm:block" aria-hidden="true" />
            {canManage && <button className="btn-gold hidden shrink-0 whitespace-nowrap !px-3 min-[360px]:inline-flex" onClick={() => startNew(gradeMatch ? { grade: Number(gradeMatch[1]) as Grade } : undefined)} title={t('nav.addMaterial')}>
              <Plus size={18} /><span className="hidden xl:inline">{t('nav.addMaterial')}</span>
            </button>}
            <ProBadge />
            <UserMenu />
          </div>
        </div>
        {mobileSearch && <div className="border-t border-parchment-300 px-4 py-2 lg:hidden"><GlobalSearch onDone={() => setMobileSearch(false)} /></div>}
        <div className="meander opacity-50" />
      </header>

      <div className="mx-auto flex w-full max-w-[1440px] flex-1">
        <aside className="print-hide sticky top-[76px] hidden h-[calc(100vh-76px)] w-64 shrink-0 overflow-y-auto border-r border-parchment-300 p-4 scrollbar-thin lg:block">
          <SidebarNav />
        </aside>
        <main className="min-w-0 flex-1 px-4 py-6 sm:py-8 lg:px-8">
          {cloud === 'loading' && resources.length === 0 ? (
            <div className="frame flex flex-col items-center px-6 py-16 text-center" role="status" aria-live="polite">
              <span className="h-10 w-10 animate-spin rounded-full border-4 border-bronze/30 border-t-bronze" />
              <p className="mt-4 font-display text-lg text-navy">{t('remote.loading')}</p>
            </div>
          ) : <><SubscriptionBanner />{children}</>}
        </main>
      </div>

      <footer className="print-hide relative mt-16 bg-[#0B0907] text-parchment/70">
        <Skyline className="pointer-events-none absolute inset-x-0 bottom-full h-20 w-full opacity-[.18]" fill="#1E293B" light="rgba(30,41,59,.25)" rim="rgba(180,83,9,.6)" />
        <div className="meander-light opacity-60" />
        <div className="mx-auto grid max-w-[1440px] gap-6 px-4 py-8 text-sm sm:px-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] xl:items-center lg:px-8">
          <div className="flex flex-col gap-4">
            <p className="flex items-center gap-2.5"><BrandMark size={32} dark /><span><span className="font-crest font-bold text-bronze-light">{t('app.name')}</span> — {t('app.footer')}</span></p>
            <div><LangMenu up dark /></div>
          </div>
          <div className="grid gap-4 md:grid-cols-2" data-footer-contacts>
            <ContactCard href={ADMIN_TELEGRAM_URL} external data="admin" icon={<Send size={18} className="-translate-x-px translate-y-px" />} iconBg="bg-[#229ED9]"
              label={t('footer.admin')} value={`@${ADMIN_TELEGRAM}`} hint={t('footer.adminHint')} action={<span className="grid h-8 w-8 place-items-center text-parchment/45" aria-hidden="true"><ArrowUpRight size={16} /></span>} />
            <ContactCard href={ADMIN_PHONE_URL} data="phone" icon={<Phone size={18} />} iconBg="bg-emerald-600"
              label={t('footer.phone')} value={ADMIN_PHONE} hint={t('footer.phoneHint')} action={<CopyButton text={ADMIN_PHONE} label={t('footer.copy')} done={t('footer.copied')} />} />
          </div>
        </div>
      </footer>

      {/* Mobile drawer */}
      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={t('nav.menu')} data-drawer
          onKeyDown={(e) => { if (e.key === 'Escape') setDrawer(false); }}>
          <div className="absolute inset-0 bg-navy-900/50" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] animate-fade-in overflow-y-auto bg-parchment p-4 shadow-lift">
            <div className="mb-4 flex items-center justify-between"><Logo /><button className="rounded-lg p-2 hover:bg-parchment-200" onClick={() => setDrawer(false)} aria-label={t('nav.close')}><X size={20} /></button></div>
            <SidebarNav onNavigate={() => setDrawer(false)} />
          </div>
        </div>
      )}

      <ResourceViewer />
      {draw && <DrawModal key={draw.grade ?? 'all'} />}
      {packDialog && <PackDialog />}
      {packRun && <PackRunBar />}
      {score.open && <ScoreboardPanel />}
      {canManage && editing && <MaterialEditor key={editing.mode === 'edit' ? editing.resource.id : 'new'} />}
    </div>
  );
}

/** Copies a value (the admin's phone) and shows a tick for a moment. */
function CopyButton({ text, label, done }: { text: string; label: string; done: string }) {
  const [ok, setOk] = useState(false);
  useEffect(() => { if (!ok) return; const id = window.setTimeout(() => setOk(false), 1600); return () => window.clearTimeout(id); }, [ok]);
  return (
    <button type="button" title={ok ? done : label} aria-label={ok ? done : label} data-footer-copy
      onClick={() => { void navigator.clipboard?.writeText(text).then(() => setOk(true), () => {}); }}
      className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-parchment/60 transition hover:bg-white/10 hover:text-parchment">
      {ok ? <Check size={16} className="text-emerald-400" /> : <Copy size={16} />}
    </button>
  );
}

/** Footer contact: the Telegram and phone cards share this, so both have exactly the same size and type. */
function ContactCard({ href, external, data, icon, iconBg, label, value, hint, action }: {
  href: string; external?: boolean; data: 'admin' | 'phone'; icon: ReactNode; iconBg: string; label: string; value: string; hint: string; action: ReactNode;
}) {
  return (
    <div className="flex h-full min-h-[84px] min-w-0 items-center gap-2.5 rounded-2xl border border-white/10 bg-white/5 px-3.5 py-3.5 transition hover:border-bronze-light/50 hover:bg-white/10 sm:gap-3 sm:px-4" data-footer-card={data}>
      <a href={href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className="group flex min-w-0 flex-1 items-center gap-3"
        aria-label={`${label}: ${value}`} {...{ [`data-footer-${data}`]: '' }}>
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-white ${iconBg}`}>{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[11px] font-semibold uppercase tracking-[0.14em] text-parchment/55">{label}</span>
          <span className="tnum block truncate text-[13px] font-semibold text-parchment min-[360px]:text-[14px] min-[400px]:text-[15px] group-hover:text-bronze-light" data-footer-value>{value}</span>
          <span className="block truncate text-xs text-parchment/55">{hint}</span>
        </span>
      </a>
      <span className="hidden shrink-0 min-[360px]:block">{action}</span>
    </div>
  );
}
