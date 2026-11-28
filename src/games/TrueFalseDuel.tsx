import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Shield, Swords, Timer, Trophy, X } from 'lucide-react';
import type { Statement } from '@/data/types';
import { useI18n } from '@/i18n';
import { shuffle } from '@/lib/export';
import { sfx } from '@/lib/sound';
import GameHud from './GameHud';

const SECONDS = 15;
type Pick = boolean | null; // true = "Haqiqat", false = "Afsona"

export default function TrueFalseDuel({ statements }: { statements: Statement[] }) {
  const { t, tr } = useI18n();
  const [teams, setTeams] = useState([t('games.truefalse.teamA'), t('games.truefalse.teamB')]);
  const [started, setStarted] = useState(false);
  const [round, setRound] = useState(0);
  const deck = useMemo(() => shuffle(statements),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [statements, round]);
  const [i, setI] = useState(0);
  const [picks, setPicks] = useState<[Pick, Pick]>([null, null]);
  const [revealed, setRevealed] = useState(false);
  const [left, setLeft] = useState(SECONDS);
  const [score, setScore] = useState<[number, number]>([0, 0]);
  const done = i >= deck.length;
  const st = deck[Math.min(i, deck.length - 1)];
  const picksRef = useRef(picks); picksRef.current = picks;

  const reveal = () => {
    setRevealed(true);
    const p = picksRef.current;
    const gained: [number, number] = [p[0] === st.isTrue ? 100 : 0, p[1] === st.isTrue ? 100 : 0];
    setScore((s) => [s[0] + gained[0], s[1] + gained[1]]);
    if (gained[0] || gained[1]) sfx.correct(); else sfx.wrong();
  };

  // 15-second countdown per statement
  useEffect(() => {
    if (!started || revealed || done) return;
    if (left <= 0) { reveal(); return; }
    const id = setTimeout(() => { setLeft((x) => x - 1); if (left <= 4) sfx.beep(); }, 1000);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, revealed, left, done]);
  // both teams answered → reveal at once
  useEffect(() => { if (started && !revealed && picks[0] !== null && picks[1] !== null) reveal(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [picks]);

  // keyboard: team A — Q (Haqiqat) / W (Afsona); team B — O / P; Enter — next
  useEffect(() => {
    if (!started) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      const k = e.key.toLowerCase();
      const map: Record<string, [0 | 1, boolean]> = { q: [0, true], w: [0, false], o: [1, true], p: [1, false] };
      if (map[k] && !revealed) choose(map[k][0], map[k][1]);
      if (k === 'enter' && revealed) next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const choose = (team: 0 | 1, v: boolean) => setPicks((p) => (p[team] !== null ? p : (team === 0 ? [v, p[1]] : [p[0], v])));
  const next = () => { setI((x) => x + 1); setPicks([null, null]); setRevealed(false); setLeft(SECONDS); };
  const restart = () => { setRound((r) => r + 1); setI(0); setPicks([null, null]); setRevealed(false); setLeft(SECONDS); setScore([0, 0]); };

  if (!started) {
    return (
      <div className="frame mx-auto max-w-2xl p-6 text-center">
        <Swords size={40} className="mx-auto text-bronze" />
        <h3 className="mt-2 text-2xl font-semibold text-navy">{t('games.truefalse.setup')}</h3>
        <p className="mt-1 text-sm text-navy-500">{t('games.truefalse.rules', { n: SECONDS })}</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {[0, 1].map((k) => (
            <label key={k} className="block text-left">
              <span className="label">{t('games.truefalse.team')} {k + 1}</span>
              <input className="input !text-lg font-display" value={teams[k]} onChange={(e) => setTeams((tm) => tm.map((x, j) => (j === k ? e.target.value : x)))} />
            </label>
          ))}
        </div>
        <p className="mt-3 text-xs text-navy-500">{t('games.truefalse.keys')}</p>
        <button className="btn-gold mt-5 !px-6 !py-3 !text-base" onClick={() => setStarted(true)}><Swords size={18} />{t('common.start')}</button>
      </div>
    );
  }

  if (done) {
    const w = score[0] === score[1] ? -1 : score[0] > score[1] ? 0 : 1;
    return (
      <div className="flex flex-col items-center py-8 text-center animate-pop">
        <Trophy size={72} className="text-bronze-light" />
        <p className="mt-3 font-display text-4xl font-semibold text-navy">{w === -1 ? t('games.truefalse.draw') : t('games.truefalse.winner', { team: teams[w] })}</p>
        <p className="mt-2 font-crest text-2xl text-bronze">{teams[0]} {score[0]} : {score[1]} {teams[1]}</p>
        <button className="btn-gold mt-6" onClick={restart}>{t('common.restart')}</button>
      </div>
    );
  }

  const pct = (left / SECONDS) * 100;
  return (
    <div>
      <GameHud onRestart={restart} stats={[{ label: t('quiz.question'), value: `${i + 1}/${deck.length}` }]} />
      <div className="grid items-stretch gap-3 lg:grid-cols-[1fr_minmax(0,2fr)_1fr]">
        <TeamPanel side={0} name={teams[0]} score={score[0]} pick={picks[0]} revealed={revealed} truth={st.isTrue} onPick={(v) => choose(0, v)} />
        <div className="frame flex flex-col items-center justify-center p-5 text-center">
          <div className="relative grid h-20 w-20 place-items-center">
            <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90"><circle cx="18" cy="18" r="16" fill="none" stroke="#E7DAC3" strokeWidth="3" />
              <circle cx="18" cy="18" r="16" fill="none" stroke={left <= 4 ? '#DC2626' : '#D97706'} strokeWidth="3" strokeDasharray={`${pct} 100`} pathLength={100} strokeLinecap="round" className="transition-all duration-1000 ease-linear" /></svg>
            <span className={`tnum font-crest text-2xl font-bold ${left <= 4 ? 'text-red-600' : 'text-navy'}`}>{revealed ? <Timer size={22} /> : left}</span>
          </div>
          <p className="mt-4 font-display text-2xl leading-snug text-navy sm:text-3xl">{tr(st.text)}</p>
          {revealed && (
            <div className="mt-4 w-full animate-fade-in">
              <p className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 font-crest text-lg font-bold ${st.isTrue ? 'bg-emerald-600 text-white' : 'bg-[#7C2D12] text-white'}`}>
                {st.isTrue ? <Check size={18} /> : <X size={18} />}{st.isTrue ? t('games.truefalse.true') : t('games.truefalse.false')}
              </p>
              {tr(st.explain) && <p className="mt-3 rounded-lg bg-bronze-pale px-3 py-2 text-sm text-ink">{tr(st.explain)}</p>}
              <button className="btn-primary mt-4" onClick={next}>{t('common.next')}</button>
            </div>
          )}
        </div>
        <TeamPanel side={1} name={teams[1]} score={score[1]} pick={picks[1]} revealed={revealed} truth={st.isTrue} onPick={(v) => choose(1, v)} />
      </div>
    </div>
  );
}

function TeamPanel({ side, name, score, pick, revealed, truth, onPick }: {
  side: 0 | 1; name: string; score: number; pick: Pick; revealed: boolean; truth: boolean; onPick: (v: boolean) => void;
}) {
  const { t } = useI18n();
  const right = revealed && pick === truth;
  return (
    <div className={`flex flex-col rounded-xl border-2 p-4 transition ${side === 0 ? 'bg-navy text-parchment' : 'bg-[#4A1D0A] text-parchment'} ${right ? 'border-emerald-400 ring-4 ring-emerald-400/30' : 'border-bronze/50'}`}>
      <div className="flex items-center gap-2">
        <Shield className="text-bronze-light" />
        <span className="min-w-0 flex-1 truncate font-display text-xl">{name}</span>
        <span className="font-crest text-2xl font-bold text-bronze-light">{score}</span>
      </div>
      <div className="mt-4 grid flex-1 grid-cols-2 gap-2 lg:grid-cols-1">
        {[true, false].map((v) => {
          const chosen = pick === v;
          return (
            <button key={String(v)} disabled={pick !== null || revealed} onClick={() => onPick(v)}
              className={`rounded-lg border-2 px-3 py-4 font-crest text-base font-bold tracking-wide transition sm:text-lg
                ${chosen ? (revealed ? (v === truth ? 'border-emerald-400 bg-emerald-600' : 'border-red-400 bg-red-700') : 'border-bronze-light bg-bronze') : 'border-white/20 bg-white/5 hover:bg-white/15'}
                ${pick !== null && !chosen ? 'opacity-40' : ''}`}>
              {v ? t('games.truefalse.true') : t('games.truefalse.false')}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-center text-xs text-parchment/60">{pick === null ? (revealed ? t('games.truefalse.noAnswer') : t('games.truefalse.thinking')) : revealed ? (right ? '+100' : '0') : t('games.truefalse.answered')}</p>
    </div>
  );
}
