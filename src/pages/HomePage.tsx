import { Link } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import {
  ArrowRight, BookOpenText, Bookmark, Dices, Download, FolderKanban, Languages, Layers3, ListChecks, MonitorPlay, Play, RotateCcw, Search, Trophy, Upload,
} from 'lucide-react';
import { useI18n } from '@/i18n';
import { useStore } from '@/context/store';
import { GRADES, RESOURCE_TYPES, type Grade } from '@/data/types';
import { TOPICS } from '@/data/topics';
import { yearLabel } from '@/data/resources';
import { GRADE_THEMES, MOTIF_PATHS } from '@/data/gradeThemes';
import Crest from '@/components/Crest';
import ResourceCard from '@/components/ResourceCard';
import TypeIcon from '@/components/TypeIcon';
import SaveStatus from '@/components/SaveStatus';
import ContinentHall from '@/components/heritage/ContinentHall';
import { MapTexture, Skyline, SunStone } from '@/components/heritage/Monuments';
import { useDataActions } from '@/components/DataMenu';

const FEATURED = ['lesson-g8-timurids', 'game-whoami-8-uzbekistan', 'quiz-g11-karakalpakstan', 'slides-g7-kushan-silk'];

/** Topic of the day (stable for a calendar day). */
function spotlightTopic() {
  const d = new Date();
  const day = Math.floor((d.getTime() - new Date(d.getFullYear(), 0, 0).getTime()) / 86_400_000);
  return TOPICS[day % TOPICS.length];
}

export default function HomePage() {
  const { t, tr, lang } = useI18n();
  const { resources, startNew, open, openDraw, openScore, packs, startPack } = useStore();
  const data = useDataActions();
  const { canManage } = useAuth();
  const countFor = (g: number) => resources.filter((r) => r.grade === g).length;
  const featured = FEATURED.map((id) => resources.find((r) => r.id === id)).filter(Boolean) as typeof resources;
  const topic = spotlightTopic();
  const ev = topic.events[0];
  const spotLesson = resources.find((r) => r.id === `lesson-${topic.id}`);
  const spotQuiz = resources.find((r) => r.id === `quiz-${topic.id}`);
  const recentPack = [...packs].sort((a, b) => (b.lastUsed ?? b.updatedAt) - (a.lastUsed ?? a.updatedAt))[0];
  const th = GRADE_THEMES[topic.grade];

  return (
    <div className="space-y-14">
      {/* ── Hero: editorial folio + spotlight ── */}
      <section className="relative overflow-hidden rounded-[1.4rem] bg-[#0B0907] text-parchment shadow-[0_30px_70px_-25px_rgba(0,0,0,.75)]">
        {/* cinematic sky: obsidian night fading into a warm sunset over the monuments */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_75%_100%,rgba(234,88,12,.55),transparent_55%),radial-gradient(ellipse_at_10%_0%,rgba(30,41,59,.95),transparent_60%),linear-gradient(180deg,#0B0907_0%,#17110B_55%,#3A1A08_100%)]" />
        <MapTexture className="pointer-events-none absolute inset-0 h-full w-full" />
        <svg className="pointer-events-none absolute right-[34%] top-6 hidden h-28 w-28 opacity-50 lg:block" viewBox="0 0 120 120" aria-hidden="true"><SunStone cx={60} cy={60} r={56} /></svg>
        <Skyline className="pointer-events-none absolute inset-x-0 bottom-0 h-40 w-full opacity-90 sm:h-48" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/60 to-transparent" />
        <div className="meander-light absolute inset-x-0 top-3 opacity-50" />
        <div className="relative grid grid-cols-[minmax(0,1fr)] gap-8 px-5 pb-44 pt-12 sm:px-10 sm:pb-52 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-10 lg:pt-14">
          <div className="flex min-w-0 flex-col">
            <p className="kicker !text-bronze-light">{t('home.heroKicker')}</p>
            <p aria-hidden="true" className="mt-3 bg-gradient-to-b from-[#F7F3EC] via-[#D8D0C2] to-[#B8873F] bg-clip-text font-display text-[3.2rem] font-semibold uppercase leading-[0.95] tracking-[0.03em] text-transparent drop-shadow-[0_2px_18px_rgba(0,0,0,.55)] sm:text-[5.2rem]">TarixNoma</p>
            <h1 className="mt-4 text-balance break-words font-display text-[1.6rem] font-medium italic leading-snug text-parchment/90 sm:text-[2.1rem]">{t('home.heroTitle')}</h1>
            <p className="mt-5 max-w-xl text-[1.05rem] leading-relaxed text-parchment/75">{t('home.heroText')}</p>
            <ul className="mt-6 grid max-w-xl gap-2.5 sm:grid-cols-3">
              {[{ i: Layers3, k: 'home.value1' }, { i: MonitorPlay, k: 'home.value2' }, { i: Languages, k: 'home.value3' }].map(({ i: I, k }) => (
                <li key={k} className="flex items-start gap-2 text-sm text-parchment/85"><I size={18} className="mt-0.5 shrink-0 text-bronze-light" />{t(k)}</li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-2.5">
              <a href="#grades" className="btn-gold !px-5 !py-2.5">{t('home.chooseGrade')}<ArrowRight size={16} /></a>
              <Link to="/packs" className="btn border border-white/25 !px-5 !py-2.5 text-parchment hover:bg-white/10"><FolderKanban size={16} />{t('packs.title')}</Link>
              {canManage && <button className="btn !px-3 text-parchment/80 hover:bg-white/10 hover:text-parchment" onClick={() => startNew()}><Upload size={16} />{t('nav.addMaterial')}</button>}
            </div>
            <dl className="mt-8 grid grid-cols-2 gap-px backdrop-blur-sm sm:grid-cols-4 overflow-hidden rounded-xl border border-white/10 bg-white/10 pt-0">
              {[
                { k: 'materials', v: resources.length }, { k: 'grades', v: GRADES.length },
                { k: 'games', v: resources.filter((r) => r.type === 'game').length }, { k: 'langs', v: 3 },
              ].map((s) => (
                <div key={s.k} className="bg-black/45 px-3 py-3 sm:px-4">
                  <dt className="text-[10px] uppercase tracking-[0.14em] text-parchment/55 sm:text-[11px]">{t(`home.stats.${s.k}`)}</dt>
                  <dd className="tnum font-crest text-xl font-bold text-bronze-light sm:text-2xl">{s.v}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Spotlight / Quick start card */}
          <aside className="frame self-start p-5 text-ink sm:p-6" aria-label={t('home.spotlight')}>
            <div className="flex items-center justify-between">
              <p className="kicker">{t('home.spotlight')}</p>
              <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: th.tint, color: th.deep }}>{t('grade.label', { n: topic.grade })}</span>
            </div>
            <div className="mt-4 flex items-start gap-4">
              <div className="grid h-[4.5rem] w-[4.5rem] shrink-0 place-items-center rounded-2xl text-white shadow-card" style={{ background: `linear-gradient(160deg, ${th.accent}, ${th.deep})` }}>
                <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#FDE68A" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={MOTIF_PATHS[th.motif]} /></svg>
              </div>
              <div className="min-w-0">
                {ev && <p className="tnum font-crest text-3xl font-bold leading-none text-bronze-dark">{yearLabel(ev.year, lang)}</p>}
                {ev && <p className="mt-1.5 text-[15px] font-medium leading-snug text-navy">{tr(ev.text)}</p>}
              </div>
            </div>
            <h2 className="mt-4 font-display text-xl font-semibold leading-snug text-navy">{tr(topic.title)}</h2>
            <p className="mt-1 line-clamp-2 text-sm text-navy-500">{tr(topic.summary)}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {spotLesson && <button className="btn-primary !py-1.5" onClick={() => open(spotLesson)}><BookOpenText size={15} />{t('home.openLesson')}</button>}
              {spotQuiz && <button className="btn-outline !py-1.5" onClick={() => open(spotQuiz)}><ListChecks size={15} />{t('home.startQuiz')}</button>}
            </div>
            <div className="my-5 h-px bg-gradient-to-r from-bronze/40 via-bronze/15 to-transparent" />
            <p className="eyebrow mb-2">{t('home.quickStart')}</p>
            <ul className="space-y-1.5">
              <li>
                {recentPack ? (
                  <button className="group flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-parchment-200" onClick={() => startPack(recentPack.id)}>
                    <span className="grid h-9 w-9 place-items-center rounded-lg bg-navy text-bronze-light"><Play size={16} /></span>
                    <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-navy">{t('home.resumePack')}</span><span className="block truncate text-xs text-navy-500">{recentPack.title}</span></span>
                    <ArrowRight size={15} className="text-navy-300 transition group-hover:translate-x-0.5 group-hover:text-bronze" />
                  </button>
                ) : (
                  <Link to="/packs" className="group flex w-full items-center gap-3 rounded-lg px-2 py-2 hover:bg-parchment-200">
                    <span className="grid h-9 w-9 place-items-center rounded-lg bg-navy text-bronze-light"><FolderKanban size={16} /></span>
                    <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-navy">{t('home.buildPack')}</span><span className="block text-xs text-navy-500">{t('tools.packsDesc')}</span></span>
                    <ArrowRight size={15} className="text-navy-300 transition group-hover:translate-x-0.5 group-hover:text-bronze" />
                  </Link>
                )}
              </li>
              {[{ icon: Dices, k: 'draw.title', d: 'tools.drawDesc', fn: () => openDraw() }, { icon: Trophy, k: 'score.title', d: 'tools.scoreDesc', fn: () => openScore() }].map(({ icon: I, k, d, fn }) => (
                <li key={k}>
                  <button className="group flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-parchment-200" onClick={fn}>
                    <span className="grid h-9 w-9 place-items-center rounded-lg bg-bronze-pale text-bronze-dark"><I size={16} /></span>
                    <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-navy">{t(k)}</span><span className="block truncate text-xs text-navy-500">{t(d)}</span></span>
                    <ArrowRight size={15} className="text-navy-300 transition group-hover:translate-x-0.5 group-hover:text-bronze" />
                  </button>
                </li>
              ))}
            </ul>
          </aside>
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
                  <p className="tnum mt-1 text-[11px] font-medium uppercase tracking-wider" style={{ color: gt.accent }}>{tr(gt.span)}</p>
                  <span className="tnum mt-3 rounded-full border border-parchment-300 bg-parchment-100 px-2.5 py-0.5 text-xs font-medium text-navy-700">{t('grade.materials', { n: countFor(g) })}</span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* ── Four-continent heritage hall ── */}
      <ContinentHall />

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
            { icon: MonitorPlay, text: t('home.toolClassroom'), to: '/grade/9?tab=quiz' },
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
            <p className="mt-1 text-sm text-navy-500">{t('data.hint')}</p>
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
