import { Link } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import {
  ArrowRight, Bookmark, Download, FolderKanban, Languages, Layers3, MonitorPlay, RotateCcw, Search, Upload,
} from 'lucide-react';
import { useI18n } from '@/i18n';
import { useStore } from '@/context/store';
import { GRADES, RESOURCE_TYPES, type Grade } from '@/data/types';
import { GRADE_THEMES, MOTIF_PATHS } from '@/data/gradeThemes';
import Crest from '@/components/Crest';
import ResourceCard from '@/components/ResourceCard';
import TypeIcon from '@/components/TypeIcon';
import SaveStatus from '@/components/SaveStatus';
import { OPEN_GRADES_EVENT } from '@/components/Layout';
import { MapTexture, Skyline, SunStone } from '@/components/heritage/Monuments';
import { useDataActions } from '@/components/DataMenu';

const FEATURED = ['lesson-g8-timurids', 'game-whoami-8-uzbekistan', 'quiz-g11-karakalpakstan', 'slides-g7-kushan-silk'];

export default function HomePage() {
  const { t, tr } = useI18n();
  const { resources, startNew, cloud } = useStore();
  /** smooth-scroll to the grade cards and focus the first one (keyboard users can pick at once) */
  const showGrades = () => {
    const sec = document.getElementById('grades');
    if (!sec) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    sec.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    sec.querySelector<HTMLElement>('a[href], button')?.focus({ preventScroll: true });
    // the side menu's "Sinflar" opens as well
    window.dispatchEvent(new Event(OPEN_GRADES_EVENT));
  };
  const data = useDataActions();
  const { canManage } = useAuth();
  const countFor = (g: number) => resources.filter((r) => r.grade === g).length;
  const featured = FEATURED.map((id) => resources.find((r) => r.id === id)).filter(Boolean) as typeof resources;

  return (
    <div className="space-y-14">
      {/* ── Hero: editorial folio ── */}
      <section className="relative overflow-hidden rounded-[1.4rem] bg-[#0B0907] text-parchment shadow-[0_30px_70px_-25px_rgba(0,0,0,.75)]">
        {/* cinematic sky: obsidian night fading into a warm sunset over the monuments */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_75%_100%,rgba(234,88,12,.55),transparent_55%),radial-gradient(ellipse_at_10%_0%,rgba(30,41,59,.95),transparent_60%),linear-gradient(180deg,#0B0907_0%,#17110B_55%,#3A1A08_100%)]" />
        <MapTexture className="pointer-events-none absolute inset-0 h-full w-full" />
        <svg className="pointer-events-none absolute right-[34%] top-6 hidden h-28 w-28 opacity-50 lg:block" viewBox="0 0 120 120" aria-hidden="true"><SunStone cx={60} cy={60} r={56} /></svg>
        <Skyline className="pointer-events-none absolute inset-x-0 bottom-0 h-40 w-full opacity-90 sm:h-48" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/60 to-transparent" />
        <div className="meander-light absolute inset-x-0 top-3 opacity-50" />
        <div className="relative grid grid-cols-[minmax(0,1fr)] gap-8 px-5 pb-44 pt-12 sm:px-10 sm:pb-52 lg:pt-14">
          <div className="flex min-w-0 flex-col">
            <p className="kicker !text-bronze-light">{t('home.heroKicker')}</p>
            <p aria-hidden="true" className="mt-3 bg-gradient-to-b from-[#F7F3EC] via-[#D8D0C2] to-[#B8873F] bg-clip-text font-display text-[3.2rem] font-semibold uppercase leading-[0.95] tracking-[0.03em] text-transparent drop-shadow-[0_2px_18px_rgba(0,0,0,.55)] sm:text-[5.2rem]">TarixNoma</p>
            <h1 className="mt-4 text-balance break-words font-display text-[1.6rem] font-medium italic leading-snug text-parchment/90 sm:text-[2.1rem]">{t('home.heroTitle')}</h1>
            <ul className="mt-7 grid max-w-4xl gap-3 sm:grid-cols-3" data-hero-values>
              {[{ i: Layers3, k: 'home.value1' }, { i: MonitorPlay, k: 'home.value2' }, { i: Languages, k: 'home.value3' }].map(({ i: I, k }) => (
                <li key={k} className="flex items-center gap-3.5 rounded-2xl border border-white/15 bg-black/35 px-4 py-4 text-[1.05rem] font-medium leading-snug text-parchment backdrop-blur-sm sm:px-5 sm:text-[1.1rem]">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-bronze/20 ring-1 ring-bronze-light/40"><I size={22} className="text-bronze-light" /></span>
                  <span className="min-w-0">{t(k)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-2.5">
              {/* HashRouter: "#grades" would be read as a route, so scroll in code instead */}
              <button type="button" className="btn-gold !px-5 !py-2.5" data-choose-grade onClick={showGrades}>{t('home.chooseGrade')}<ArrowRight size={16} /></button>
              <Link to="/packs" className="btn border border-white/25 !px-5 !py-2.5 text-parchment hover:bg-white/10"><FolderKanban size={16} />{t('packs.title')}</Link>
              {canManage && <button className="btn !px-3 text-parchment/80 hover:bg-white/10 hover:text-parchment" onClick={() => startNew()}><Upload size={16} />{t('nav.addMaterial')}</button>}
            </div>
            <dl className="mt-9 grid max-w-4xl grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/15 bg-white/10 backdrop-blur-sm sm:grid-cols-4" data-hero-stats>
              {[
                { k: 'materials', v: resources.length }, { k: 'grades', v: GRADES.length },
                { k: 'games', v: resources.filter((r) => r.type === 'game').length }, { k: 'langs', v: 3 },
              ].map((s) => (
                <div key={s.k} className="flex flex-col-reverse items-center justify-center gap-1 bg-black/45 px-3 py-4 text-center sm:py-5">
                  <dt className="text-[11px] font-medium uppercase tracking-[0.14em] text-parchment/65 sm:text-xs">{t(`home.stats.${s.k}`)}</dt>
                  <dd className="tnum font-crest text-2xl font-bold leading-none text-bronze-light sm:text-3xl">{s.v}</dd>
                </div>
              ))}
            </dl>
          </div>

        </div>
      </section>

      {/* ── Grade showcase ── */}
      <section id="grades" className="scroll-mt-24">
        <div className="mb-8 flex flex-col items-center text-center">
          <p className="kicker">{t('nav.grades')}</p>
          <h2 className="mt-2 text-3xl font-semibold text-navy sm:text-4xl">{t('home.chooseGrade')}</h2>
          <p className="mt-2 max-w-xl text-navy-500">{t('home.chooseGradeText')}</p>
          <div className="meander mt-5 w-48 opacity-70" />
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-7">
          {GRADES.map((g) => {
            const gt = GRADE_THEMES[g as Grade];
            return (
              <Link key={g} to={`/grade/${g}`} className="card group flex flex-col overflow-hidden !rounded-2xl transition duration-300 hover:-translate-y-1 hover:shadow-lift">
                <div className="relative flex h-28 items-end justify-center overflow-hidden" style={{ background: `linear-gradient(180deg, ${gt.tint}, rgba(255,255,255,0))` }}>
                  <div className="absolute inset-x-0 top-0 h-[3px]" style={{ background: gt.accent }} />
                  <svg className="absolute -right-3 -top-3 h-24 w-24 opacity-[.13] transition duration-500 group-hover:rotate-6 group-hover:opacity-20" viewBox="0 0 24 24" fill="none" stroke={gt.deep} strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={MOTIF_PATHS[gt.motif]} /></svg>
                  <div className="relative translate-y-5 transition duration-300 group-hover:translate-y-3"><Crest grade={g} size={64} /></div>
                </div>
                <div className="flex flex-1 flex-col items-center px-3 pb-5 pt-7 text-center">
                  <h3 className="text-xl font-semibold text-navy">{t('grade.label', { n: g })}</h3>
                  <p className="mt-1 min-h-[2.6em] font-display text-[13px] italic leading-snug text-navy-700">{t(`gradeEra.${g}`)}</p>
                  <p className="tnum mb-3 mt-1 text-[11px] font-medium uppercase leading-snug tracking-wider" style={{ color: gt.accent }} data-grade-span>{tr(gt.span)}</p>
                  <span className="tnum mt-auto rounded-full border border-parchment-300 bg-parchment-100 px-2.5 py-0.5 text-xs font-medium text-navy-700">{t('grade.materials', { n: countFor(g) })}</span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* ── Resource types ── */}
      <section className="card grid divide-y divide-parchment-300 !rounded-2xl sm:grid-cols-5 sm:divide-x sm:divide-y-0">
        {RESOURCE_TYPES.map((type) => (
          <div key={type} className="flex items-center gap-3 px-5 py-4 sm:flex-col sm:py-6 sm:text-center">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-navy text-bronze-light shadow-card"><TypeIcon type={type} size={20} /></span>
            <div>
              <p className="font-semibold text-navy">{t(`tabs.${type}`)}</p>
              <p className="tnum text-xs text-navy-500">{resources.filter((r) => r.type === type).length}</p>
            </div>
          </div>
        ))}
      </section>

      {/* ── Featured ── */}
      <section>
        <h2 className="rule-title mb-5 text-2xl font-semibold text-navy">{t('home.featured')}</h2>
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">{featured.map((r) => <ResourceCard key={r.id} r={r} showGrade />)}</div>
      </section>

      {/* ── Teacher tools & data ── */}
      <section className="frame p-6 sm:p-8">
        <h2 className="rule-title text-2xl font-semibold text-navy">{t('home.quickTools')}</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Search, text: t('home.toolSearch'), to: '/search' },
            { icon: FolderKanban, text: t('tools.packsDesc'), to: '/packs' },
            { icon: Bookmark, text: t('home.toolBookmarks'), to: '/bookmarks' },
            { icon: MonitorPlay, text: t('home.toolClassroom'), to: '/grade/9' },
          ].map(({ icon: I, text, to }, i) => (
            <Link key={i} to={to} className="group rounded-xl border border-parchment-300 bg-parchment-100/70 p-4 transition hover:-translate-y-0.5 hover:border-bronze/60 hover:shadow-card">
              <I className="mb-2 text-bronze transition group-hover:scale-110" /><p className="text-sm font-medium text-navy">{text}</p>
            </Link>
          ))}
        </div>
        {canManage && <div className="mt-6 grid gap-4 rounded-xl border border-parchment-300 bg-parchment-100/60 p-4 sm:p-5 lg:grid-cols-[1fr_auto] lg:items-center">
          {data.fileInput}
          <div>
            <p className="kicker">{t('data.menu')}</p>
            <p className="mt-1 text-sm text-navy-500">{t(cloud !== 'local' ? 'data.hintCloud' : 'data.hint')}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button className="btn-primary" onClick={data.exportDb}><Download size={16} />{t('data.export')}</button>
              <button className="btn-outline" onClick={data.pickImport}><Upload size={16} />{t('data.import')}</button>
              <button className="btn-ghost text-red-800 hover:!bg-red-50" onClick={data.requestReset}><RotateCcw size={16} />{t('data.reset')}</button>
            </div>
          </div>
          <div className="lg:w-72"><SaveStatus /></div>
        </div>}
      </section>
    </div>
  );
}
