import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { useI18n } from '@/i18n';
import { Africa, Americas, Asia, Europe, SunStone } from './Monuments';

/** Museum "exhibition hall": four display cases, one per continent. */
const HALLS = [
  { key: 'asia', roman: 'I', Art: Asia, sky: 'linear-gradient(180deg,#0E2A3A 0%,#155E75 55%,#D97706 100%)', rim: 'rgba(103,232,249,.55)', q: 'Samarqand', light: 'rgba(253,230,138,.65)' },
  { key: 'europe', roman: 'II', Art: Europe, sky: 'linear-gradient(180deg,#1C1022 0%,#5B1F2E 50%,#EA580C 100%)', rim: 'rgba(251,191,36,.6)', q: 'Rim', light: 'rgba(255,200,150,.6)' },
  { key: 'africa', roman: 'III', Art: Africa, sky: 'linear-gradient(180deg,#1F1408 0%,#7C4A12 50%,#F59E0B 100%)', rim: 'rgba(253,230,138,.6)', q: 'Misr', light: 'rgba(254,243,199,.6)' },
  { key: 'americas', roman: 'IV', Art: Americas, sky: 'linear-gradient(180deg,#0B1F17 0%,#14532D 50%,#C2410C 100%)', rim: 'rgba(134,239,172,.5)', q: 'Amerika', light: 'rgba(254,215,170,.6)' },
] as const;

export default function ContinentHall() {
  const { t } = useI18n();
  return (
    <section aria-labelledby="hall-title">
      <div className="mb-8 flex flex-col items-center text-center">
        <p className="kicker">{t('heritage.kicker')}</p>
        <h2 id="hall-title" className="mt-2 text-3xl font-semibold text-navy sm:text-4xl">{t('heritage.title')}</h2>
        <p className="mt-2 max-w-2xl text-navy-500">{t('heritage.text')}</p>
        <div className="meander mt-5 w-48 opacity-70" />
      </div>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {HALLS.map(({ key, roman, Art, sky, rim, q, light }) => (
          <Link key={key} to={`/search?q=${encodeURIComponent(q)}`} className="group relative flex flex-col overflow-hidden rounded-2xl bg-[#0B0907] shadow-lift ring-1 ring-black/40 transition duration-300 hover:-translate-y-1">
            {/* display case */}
            <div className="relative h-52 overflow-hidden" style={{ background: sky }}>
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_110%,rgba(255,180,90,.45),transparent_60%)]" />
              {key === 'americas' && <svg className="absolute right-3 top-3 h-20 w-20 opacity-60" viewBox="0 0 100 100" aria-hidden="true"><SunStone cx={50} cy={50} r={46} /></svg>}
              <svg viewBox="0 -14 300 254" className="absolute inset-x-0 bottom-0 h-[86%] w-full transition duration-700 group-hover:scale-[1.04]" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
                <Art rim={rim} light={light} />
              </svg>
              <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#0B0907] to-transparent" />
              {/* glass reflection */}
              <div className="pointer-events-none absolute -left-1/2 top-0 h-full w-1/3 -skew-x-12 bg-white/5 transition duration-700 group-hover:left-[120%]" />
            </div>
            {/* brass plaque */}
            <div className="relative flex flex-1 flex-col border-t border-bronze/40 bg-gradient-to-b from-[#1A140E] to-[#0B0907] px-5 pb-5 pt-4 text-parchment">
              <span className="absolute -top-4 left-5 grid h-8 min-w-8 place-items-center rounded-full border border-bronze-light/60 bg-[#0B0907] px-2 font-crest text-xs font-bold text-bronze-light">{roman}</span>
              <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-bronze-light/90">{t(`heritage.${key}Region`)}</p>
              <h3 className="mt-1 font-display text-2xl font-semibold text-[#F5F1EA]">{t(`heritage.${key}`)}</h3>
              <p className="mt-1.5 flex-1 text-sm leading-relaxed text-parchment/70">{t(`heritage.${key}Text`)}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-bronze-light group-hover:underline">{t('heritage.explore')}<ArrowUpRight size={15} /></span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
