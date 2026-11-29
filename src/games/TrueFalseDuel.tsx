import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Shield, X } from 'lucide-react';
import type { Statement } from '@/data/types';
import type { GameMeta } from '@/data/gameMeta';
import { useI18n } from '@/i18n';
import { shuffle } from '@/lib/export';
import { sfx } from '@/lib/sound';
import { useArena, type Team } from './arena';
import { Final } from './ChoiceGame';

type Pick = boolean | null; // true = "Haqiqat", false = "Afsona"

/**
 * True/false duel (Haqiqatmi yoki Afsona?, Bir soniya — bir fakt, Karta vs Fakt): both groups
 * answer at once (keys Q/W and O/P); the arena timer limits the time; points go to the arena.
 */
export default function TrueFalseDuel({ statements, meta }: { statements: Statement[]; meta: GameMeta }) {
  const [round, setRound] = useState(0);
  return <Duel key={round} statements={statements} meta={meta} onRestart={() => setRound((r) => r + 1)} />;
}

function Duel({ statements, meta, onRestart }: { statements: Statement[]; meta: GameMeta; onRestart: () => void }) {
  const { t, tr } = useI18n();
  const arena = useArena();
  const deck = useMemo(() => shuffle(statements.filter((s) => s.text.uz.trim())).slice(0, meta.rounds ?? 10), [statements, meta.rounds]);
  const [i, setI] = useState(0);
  const [picks, setPicks] = useState<[Pick, Pick]>([null, null]);
  const [revealed, setRevealed] = useState(false);
  const done = i >= deck.length;
  const st = deck[Math.min(i, deck.length - 1)];
  const picksRef = useRef(picks); picksRef.current = picks;

  const reveal = () => {
    if (revealed) return;
    setRevealed(true);
    arena.pause();
    const p = picksRef.current;
    const ok = [p[0] === st.isTrue, p[1] === st.isTrue];
    ([0, 1] as Team[]).forEach((k) => { if (ok[k]) arena.award(meta.points, k); });
    if (ok[0] || ok[1]) sfx.correct(); else sfx.wrong();
  };

  useEffect(() => { if (!done) arena.newQuestion(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [i]);
  // time is up → reveal with whatever was chosen
  const seen = useRef(arena.expiredCount);
  useEffect(() => {
    if (arena.expiredCount === seen.current) return;
    seen.current = arena.expiredCount;
    if (!done && !revealed) reveal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arena.expiredCount]);
  // both groups answered → reveal at once
  useEffect(() => { if (!revealed && picks[0] !== null && picks[1] !== null) reveal(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [picks]);

  const choose = (team: Team, v: boolean) => setPicks((p) => (p[team] !== null ? p : (team === 0 ? [v, p[1]] : [p[0], v])));
  const next = () => { setI((x) => x + 1); setPicks([null, null]); setRevealed(false); };

  // keyboard: group 1 — Q (true) / W (false); group 2 — O / P; Enter — next
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      const k = e.key.toLowerCase();
      const map: Record<string, [Team, boolean]> = { q: [0, true], w: [0, false], o: [1, true], p: [1, false] };
      if (map[k] && !revealed && !done) choose(map[k][0], map[k][1]);
      if (k === 'enter' && revealed) next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (done) return <Final onRestart={onRestart} />;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-full bg-navy px-3 py-1 font-semibold text-parchment tnum">{t('quiz.question')} {i + 1}/{deck.length}</span>
        <span className="text-xs text-navy-500">{t('games.truefalse.keys')}</span>
      </div>
      <div className="grid items-stretch gap-3 lg:grid-cols-[1fr_minmax(0,2fr)_1fr]">
        <TeamPicks team={0} name={arena.names[0]} pick={picks[0]} revealed={revealed} truth={st.isTrue} points={meta.points} onPick={(v) => choose(0, v)} />
        <div className="frame flex flex-col items-center justify-center p-5 text-center">
          <p className="font-display text-2xl leading-snug text-navy sm:text-3xl" data-question>{tr(st.text)}</p>
          {revealed && (
            <div className="mt-4 w-full animate-fade-in">
              <p className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 font-crest text-lg font-bold text-white ${st.isTrue ? 'bg-emerald-600' : 'bg-[#7C2D12]'}`} role="status">
                {st.isTrue ? <Check size={18} /> : <X size={18} />}{st.isTrue ? t('games.truefalse.true') : t('games.truefalse.false')}
              </p>
              {tr(st.explain) && <p className="mt-3 rounded-lg bg-bronze-pale px-3 py-2 text-sm text-ink">{tr(st.explain)}</p>}
              <button className="btn-primary mt-4" onClick={next}>{t('common.next')}</button>
            </div>
          )}
          {!revealed && <button className="btn-ghost mt-4 text-sm" onClick={reveal}>{t('quiz.reveal')}</button>}
        </div>
        <TeamPicks team={1} name={arena.names[1]} pick={picks[1]} revealed={revealed} truth={st.isTrue} points={meta.points} onPick={(v) => choose(1, v)} />
      </div>
    </div>
  );
}

function TeamPicks({ team, name, pick, revealed, truth, points, onPick }: {
  team: Team; name: string; pick: Pick; revealed: boolean; truth: boolean; points: number; onPick: (v: boolean) => void;
}) {
  const { t } = useI18n();
  const right = revealed && pick === truth;
  return (
    <div data-team-picks={team} className={`flex flex-col rounded-xl border-2 p-4 text-parchment transition ${team === 0 ? 'bg-navy' : 'bg-[#4A1D0A]'} ${right ? 'border-emerald-400 ring-4 ring-emerald-400/30' : 'border-bronze/50'}`}>
      <div className="flex items-center gap-2">
        <Shield className="text-bronze-light" />
        <span className="min-w-0 flex-1 truncate font-display text-xl">{name}</span>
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
      <p className="mt-2 text-center text-xs text-parchment/60">{pick === null ? (revealed ? t('games.truefalse.noAnswer') : t('games.truefalse.thinking')) : revealed ? (right ? `+${points}` : '0') : t('games.truefalse.answered')}</p>
    </div>
  );
}
