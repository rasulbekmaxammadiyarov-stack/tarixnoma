import { Link } from 'react-router-dom';
import { ArrowRight, Bookmark, Download, Languages, MonitorPlay, RotateCcw, Search, Upload } from 'lucide-react';
import { useDataActions } from '@/components/DataMenu';
import { useI18n } from '@/i18n';
import { useStore } from '@/context/store';
import { GRADES, RESOURCE_TYPES } from '@/data/types';
import Crest from '@/components/Crest';
import ResourceCard from '@/components/ResourceCard';
import TypeIcon from '@/components/TypeIcon';

const FEATURED = ['lesson-g8-timurids', 'slides-g7-kushan-silk', 'quiz-g11-karakalpakstan', 'game-timeline-8-uzbekistan'];

export default function HomePage() {
  const { t } = useI18n();
  const { resources, startNew } = useStore();
  const data = useDataActions();
  const countFor = (g: number) => resources.filter((r) => r.grade === g).length;
  const featured = FEATURED.map((id) => resources.find((r) => r.id === id)).filter(Boolean) as typeof resources;

  return (
    <div className="space-y-12">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-2xl bg-navy px-6 py-10 text-parchment shadow-lift sm:px-10 sm:py-14">
        <div className="meander-light absolute inset-x-0 top-3 opacity-60" />
        <div className="meander-light absolute inset-x-0 bottom-3 rotate-180 opacity-60" />
        {/* stylised astrolabe */}
        <svg className="pointer-events-none absolute -right-16 -top-10 h-[420px] w-[420px] opacity-[0.13]" viewBox="0 0 200 200" aria-hidden="true">
          <g fill="none" stroke="#D97706" strokeWidth="1">
            <circle cx="100" cy="100" r="95" /><circle cx="100" cy="100" r="80" /><circle cx="100" cy="100" r="50" /><circle cx="100" cy="100" r="20" />
            {Array.from({ length: 24 }, (_, i) => { const a = (i * Math.PI) / 12; return <line key={i} x1={100 + 80 * Math.cos(a)} y1={100 + 80 * Math.sin(a)} x2={100 + 95 * Math.cos(a)} y2={100 + 95 * Math.sin(a)} />; })}
            <path d="M100 5v190M5 100h190M33 33l134 134M167 33 33 167" />
            <ellipse cx="100" cy="100" rx="80" ry="34" /><ellipse cx="100" cy="100" rx="34" ry="80" />
          </g>
        </svg>
        <div className="relative max-w-2xl">
          <p className="kicker !text-bronze-light">{t('home.heroKicker')}</p>
          <h1 className="mt-3 text-balance text-3xl font-semibold leading-tight sm:text-5xl">{t('home.heroTitle')}</h1>
          <p className="mt-4 text-base text-parchment/75 sm:text-lg">{t('home.heroText')}</p>
          <div className="mt-6 flex flex-wrap gap-2">
            <a href="#grades" className="btn-gold">{t('home.chooseGrade')}<ArrowRight size={16} /></a>
            <button className="btn border border-white/25 text-parchment hover:bg-white/10" onClick={() => startNew()}><Upload size={16} />{t('nav.addMaterial')}</button>
          </div>
        </div>
        <dl className="relative mt-10 grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { k: 'materials', v: resources.length }, { k: 'grades', v: GRADES.length },
            { k: 'games', v: resources.filter((r) => r.type === 'game').length }, { k: 'langs', v: 2 },
          ].map((s) => (
            <div key={s.k} className="rounded-xl border border-white/10 bg-white/5 px-4 py-3">
              <dt className="text-xs uppercase tracking-wider text-parchment/60">{t(`home.stats.${s.k}`)}</dt>
              <dd className="font-crest text-2xl font-bold text-bronze-light">{s.v}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Grades */}
      <section id="grades" className="scroll-mt-24">
        <div className="mb-6 text-center">
          <p className="kicker">{t('nav.grades')}</p>
          <h2 className="mt-1 text-2xl font-semibold text-navy sm:text-3xl">{t('home.chooseGrade')}</h2>
          <p className="mt-1 text-navy-500">{t('home.chooseGradeText')}</p>
          <div className="meander mx-auto mt-4 w-48" />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4 2xl:grid-cols-7">
          {GRADES.map((g) => (
            <Link key={g} to={`/grade/${g}`} className="group frame flex flex-col items-center px-3 pb-5 pt-6 text-center transition hover:-translate-y-1 hover:shadow-lift">
              <div className="transition group-hover:scale-105"><Crest grade={g} size={70} /></div>
              <h3 className="mt-3 text-lg font-semibold text-navy">{t('grade.label', { n: g })}</h3>
              <p className="mt-0.5 min-h-[2.5em] text-xs leading-snug text-navy-500">{t(`gradeEra.${g}`)}</p>
              <span className="mt-2 chip">{t('grade.materials', { n: countFor(g) })}</span>
              {g >= 7 && <span className="mt-2 text-[10px] font-semibold uppercase tracking-wider text-bronze">{t('track.uzbekistan')} · {t('track.world')}</span>}
            </Link>
          ))}
        </div>
      </section>

      {/* Resource types */}
      <section className="grid gap-3 sm:grid-cols-5">
        {RESOURCE_TYPES.map((type) => (
          <div key={type} className="card flex items-center gap-3 p-4 sm:flex-col sm:text-center">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-parchment-200 text-bronze"><TypeIcon type={type} size={22} /></span>
            <div>
              <p className="font-semibold text-navy">{t(`tabs.${type}`)}</p>
              <p className="text-xs text-navy-500">{resources.filter((r) => r.type === type).length}</p>
            </div>
          </div>
        ))}
      </section>

      {/* Featured */}
      <section>
        <div className="mb-4 flex items-end justify-between">
          <h2 className="text-2xl font-semibold text-navy">{t('home.featured')}</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{featured.map((r) => <ResourceCard key={r.id} r={r} showGrade />)}</div>
      </section>

      {/* Tools */}
      <section className="frame p-6 sm:p-8">
        <h2 className="text-2xl font-semibold text-navy">{t('home.quickTools')}</h2>
        <div className="meander my-4 w-40" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Search, text: t('home.toolSearch'), to: '/search' },
            { icon: Bookmark, text: t('home.toolBookmarks'), to: '/bookmarks' },
            { icon: MonitorPlay, text: t('home.toolClassroom'), to: '/grade/9?tab=quiz' },
            { icon: Languages, text: t('home.toolUpload'), onClick: () => startNew() },
          ].map(({ icon: I, text, to, onClick }, i) => {
            const inner = <><I className="mb-2 text-bronze" /><p className="text-sm font-medium text-navy">{text}</p></>;
            return to
              ? <Link key={i} to={to} className="rounded-xl border border-parchment-300 bg-parchment-100 p-4 transition hover:border-bronze">{inner}</Link>
              : <button key={i} onClick={onClick} className="rounded-xl border border-parchment-300 bg-parchment-100 p-4 text-left transition hover:border-bronze">{inner}</button>;
          })}
        </div>
        <div className="mt-6 rounded-xl border border-parchment-300 bg-parchment-100 p-4 sm:p-5">
          {data.fileInput}
          <p className="kicker">{t('data.menu')}</p>
          <p className="mt-1 text-sm text-navy-500">{t('data.hint')} · {t('data.count', { n: resources.length })}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn-primary" onClick={data.exportDb}><Download size={16} />{t('data.export')}</button>
            <button className="btn-outline" onClick={data.pickImport}><Upload size={16} />{t('data.import')}</button>
            <button className="btn-ghost text-red-800 hover:!bg-red-50" onClick={data.requestReset}><RotateCcw size={16} />{t('data.reset')}</button>
          </div>
        </div>
      </section>
    </div>
  );
}
