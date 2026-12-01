import { useEffect, useMemo, useState } from 'react';
import { uzLatin } from '@/lib/uzLatin';
import { Lightbulb, Map as MapIcon, ScrollText } from 'lucide-react';
import type { EraItem, MapQuestion } from '@/data/types';
import { useI18n } from '@/i18n';
import { AMU_DARYA, ARAL_SEA, CITIES, SYR_DARYA, UZ_OUTLINE } from '@/data/games';
import { shuffle } from '@/lib/export';
import GameHud, { WinBanner } from './GameHud';
import { useArena } from './arena';

const ROUNDS = 6;

export default function EraQuiz({ eras, mapQuestions, only }: { eras: EraItem[]; mapQuestions: MapQuestion[]; only?: 'era' | 'map' }) {
  const { t } = useI18n();
  const canEra = eras.length >= 2 && only !== 'map';
  const canMap = mapQuestions.length >= 1 && only !== 'era';
  const [mode, setMode] = useState<'era' | 'map'>(canEra ? 'era' : 'map');
  const [round, setRound] = useState(0);
  const tabs = [
    ...(canEra ? [{ id: 'era' as const, icon: ScrollText, label: t('games.era.modeEra') }] : []),
    ...(canMap ? [{ id: 'map' as const, icon: MapIcon, label: t('games.era.modeMap') }] : []),
  ];
  return (
    <div>
      {tabs.length > 1 && <div className="mb-4 inline-flex rounded-xl border border-parchment-300 bg-parchment-100 p-1">
        {tabs.map(({ id, icon: I, label }) => (
          <button key={id} onClick={() => { setMode(id); setRound((r) => r + 1); }}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${mode === id ? 'bg-navy text-parchment shadow' : 'text-navy-500 hover:text-navy'}`}>
            <I size={16} />{label}
          </button>
        ))}
      </div>}
      {mode === 'era' ? <EraMode key={`e${round}`} pool={eras} onRestart={() => setRound((r) => r + 1)} /> : <MapMode key={`m${round}`} questions={mapQuestions} onRestart={() => setRound((r) => r + 1)} />}
    </div>
  );
}

function EraMode({ pool, onRestart }: { pool: EraItem[]; onRestart: () => void }) {
  const { t, tr } = useI18n();
  const arena = useArena();
  const rounds = useMemo(() => shuffle(pool).slice(0, Math.min(ROUNDS, pool.length)).map((era) => ({
    era,
    options: shuffle([era, ...shuffle(pool.filter((e) => e.id !== era.id)).slice(0, 3)]),
  })), [pool]);
  const [i, setI] = useState(0);
  const [clues, setClues] = useState(1);
  useEffect(() => { arena.newQuestion(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [i]);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const done = i >= rounds.length;

  if (done) return <WinBanner text={`${t('games.era.finished')} — ${t('common.score')}: ${score} / ${rounds.length * 3}`} onRestart={onRestart} />;
  const cur = rounds[i];
  const pick = (id: string) => {
    if (picked) return;
    setPicked(id);
    const ok = id === cur.era.id;
    if (ok) setScore((s) => s + Math.max(1, 4 - clues));
    arena.answered(ok, Math.max(1, 4 - clues) * 10);
  };

  return (
    <div>
      <GameHud onRestart={onRestart} stats={[{ label: t('quiz.question'), value: `${i + 1}/${rounds.length}` }, { label: t('common.score'), value: score }]} />
      <div className="frame p-5 sm:p-6">
        <p className="kicker mb-3">{t('games.era.which')}</p>
        <ol className="space-y-2">
          {cur.era.clues.slice(0, picked ? cur.era.clues.length : clues).map((c, j) => (
            <li key={j} className="flex items-center gap-3 animate-fade-in">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-bronze font-crest text-sm font-bold text-white">{j + 1}</span>
              <span className="font-display text-lg text-navy sm:text-xl">{tr(c)}</span>
            </li>
          ))}
        </ol>
        {!picked && clues < cur.era.clues.length && (
          <button className="btn-ghost mt-3 !px-2 text-bronze" onClick={() => setClues((c) => c + 1)}><Lightbulb size={16} />{t('games.era.clue')} +1 <span className="text-xs text-navy-300">(−1)</span></button>
        )}
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {cur.options.map((o) => {
          const state = !picked ? 'border-parchment-300 bg-parchment-50 hover:border-bronze'
            : o.id === cur.era.id ? 'border-emerald-600 bg-emerald-50' : o.id === picked ? 'border-red-500 bg-red-50 animate-shake' : 'border-parchment-300 bg-parchment-50 opacity-60';
          return (
            <button key={o.id} onClick={() => pick(o.id)} disabled={!!picked} className={`rounded-xl border-2 px-4 py-3 text-left transition ${state}`}>
              <span className="block font-semibold text-navy">{tr(o.name)}</span>
              {picked && <span className="font-crest text-xs text-navy-500">{o.period}</span>}
            </button>
          );
        })}
      </div>
      {picked && (
        <div className="mt-4 flex items-center justify-between gap-3">
          <p className={`font-semibold ${picked === cur.era.id ? 'text-emerald-700' : 'text-red-600'}`}>{picked === cur.era.id ? `${t('common.correct')} +${Math.max(1, 4 - clues)}` : `${t('common.wrong')} — ${tr(cur.era.name)}`}</p>
          <button className="btn-primary" onClick={() => { setI(i + 1); setClues(1); setPicked(null); }}>{t('common.next')}</button>
        </div>
      )}
    </div>
  );
}

/* ---- schematic map ---- */
const K = 60;
const LON0 = 55.5, LAT0 = 46.8, COS = 0.755;
const px = (lon: number) => (lon - LON0) * COS * K;
const py = (lat: number) => (LAT0 - lat) * K;
const path = (pts: [number, number][], close = false) => pts.map(([lo, la], i) => `${i ? 'L' : 'M'}${px(lo).toFixed(1)} ${py(la).toFixed(1)}`).join(' ') + (close ? 'Z' : '');
const W = px(73.6), H = py(36.8);

function MapMode({ questions, onRestart }: { questions: MapQuestion[]; onRestart: () => void }) {
  const { t, tr, lang } = useI18n();
  const arena = useArena();
  const ML = (uz: string, kaa: string, ru: string) => (lang === 'uz' ? uzLatin(uz) : lang === 'ru' ? ru : kaa);
  const rounds = useMemo(() => shuffle(questions).slice(0, ROUNDS), [questions]);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const done = i >= rounds.length;
  const cur = rounds[Math.min(i, rounds.length - 1)];
  useEffect(() => { if (!done) arena.newQuestion(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [i]);

  const pick = (id: string) => {
    if (picked || done) return;
    setPicked(id);
    const ok = id === cur.city;
    if (ok) setScore((s) => s + 1);
    arena.answered(ok, 10);
  };

  return (
    <div>
      {done ? <WinBanner text={`${t('games.era.finished')} — ${t('common.score')}: ${score} / ${rounds.length}`} onRestart={onRestart} />
        : <GameHud onRestart={onRestart} stats={[{ label: t('quiz.question'), value: `${i + 1}/${rounds.length}` }, { label: t('common.score'), value: score }]} />}
      {!done && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-navy px-4 py-3 text-parchment">
          <p><span className="kicker !text-bronze-light">{t('games.era.findCity')}</span> <span className="ml-1 font-display text-lg sm:text-xl">{tr(cur.prompt)}</span></p>
          {picked && (
            <div className="flex items-center gap-3">
              <span className={`font-semibold ${picked === cur.city ? 'text-emerald-300' : 'text-red-300'}`}>{picked === cur.city ? t('common.correct') : t('common.wrong')}</span>
              <button className="btn-gold" onClick={() => { setI(i + 1); setPicked(null); }}>{t('common.next')}</button>
            </div>
          )}
        </div>
      )}
      <div className="frame overflow-hidden p-2">
        <svg viewBox={`-10 -10 ${W + 20} ${H + 20}`} className="mx-auto h-auto max-h-[58vh] w-full" role="img" aria-label={ML('O‘zbekiston sxematik xaritasi', 'Ózbekstannıń sxemalıq kartası', 'Схематическая карта Узбекистана')}>
          <defs>
            <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="#B45309" strokeOpacity=".12" strokeWidth="2" /></pattern>
          </defs>
          <rect x="-10" y="-10" width={W + 20} height={H + 20} fill="#F2EADD" />
          {/* graticule */}
          {[57, 60, 63, 66, 69, 72].map((lo) => <line key={lo} x1={px(lo)} x2={px(lo)} y1={0} y2={H} stroke="#B45309" strokeOpacity=".12" strokeDasharray="3 5" />)}
          {[38, 40, 42, 44, 46].map((la) => <line key={la} y1={py(la)} y2={py(la)} x1={0} x2={W} stroke="#B45309" strokeOpacity=".12" strokeDasharray="3 5" />)}
          <path d={path(ARAL_SEA, true)} fill="#BFD4DD" stroke="#6B8FA3" strokeWidth="1.5" />
          <path d={path(UZ_OUTLINE, true)} fill="#FBF3E4" stroke="#1E293B" strokeWidth="2.5" strokeLinejoin="round" />
          <path d={path(UZ_OUTLINE, true)} fill="url(#hatch)" />
          <path d={path(AMU_DARYA)} fill="none" stroke="#3F7CA3" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d={path(SYR_DARYA)} fill="none" stroke="#3F7CA3" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <text x={px(60.1)} y={py(45.2)} fontSize="14" fill="#35617A" fontStyle="italic" fontFamily="Playfair Display, serif">{ML('Orol', 'Aral', 'Арал')}</text>
          <text x={px(62.6)} y={py(40.6)} fontSize="12" fill="#35617A" fontStyle="italic" fontFamily="Playfair Display, serif" transform={`rotate(-38 ${px(62.6)} ${py(40.6)})`}>{ML('Amudaryo', 'Ámiwdárya', 'Амударья')}</text>
          <text x={px(67.0)} y={py(43.6)} fontSize="12" fill="#35617A" fontStyle="italic" fontFamily="Playfair Display, serif" transform={`rotate(-40 ${px(67)} ${py(43.6)})`}>{ML('Sirdaryo', 'Sırdárya', 'Сырдарья')}</text>
          {/* compass */}
          <g transform={`translate(${W - 40} 40)`}><circle r="22" fill="#FAF6F0" stroke="#B45309" /><path d="M0-18 5 0 0 18-5 0z" fill="#1E293B" /><path d="M0-18 5 0H-5z" fill="#D97706" /><text y="-26" textAnchor="middle" fontSize="11" fontFamily="Cinzel" fill="#1E293B">N</text></g>
          {CITIES.map((c) => {
            const reveal = !!picked || done;
            const isAns = !done && c.id === cur.city;
            const fill = reveal && isAns ? '#059669' : picked === c.id ? '#DC2626' : '#B45309';
            return (
              <g key={c.id} transform={`translate(${px(c.lon)} ${py(c.lat)})`} className="cursor-pointer" onClick={() => pick(c.id)}>
                <circle r="20" fill="transparent" />
                {reveal && isAns && <circle r="16" fill="none" stroke="#059669" strokeWidth="2.5"><animate attributeName="r" values="10;20;10" dur="1.4s" repeatCount="indefinite" /></circle>}
                <circle r="9" fill={fill} stroke="#FAF6F0" strokeWidth="3" className="transition hover:opacity-80" />
                {reveal && <text y={c.id === 'shahrisabz' ? 28 : -15} textAnchor="middle" fontSize="15" fontWeight="600" fontFamily="Inter, sans-serif" fill="#1E293B" stroke="#FAF6F0" strokeWidth="4" paintOrder="stroke">{tr(c.name)}</text>}
              </g>
            );
          })}
        </svg>
      </div>
      <p className="mt-2 text-xs text-navy-500">* {ML('Xarita sxematik — chegaralar taxminiy ko‘rsatilgan.', 'Karta sxemalıq — shegaralar shamalap kórsetilgen.', 'Карта схематическая — границы показаны приблизительно.')}</p>
    </div>
  );
}
