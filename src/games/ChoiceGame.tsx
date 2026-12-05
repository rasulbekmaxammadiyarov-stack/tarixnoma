import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Coins, Flag, Link as LinkIcon, Play, Square, Trophy, X } from 'lucide-react';
import type { ChoiceItem, L } from '@/data/types';
import type { GameMeta } from '@/data/gameMeta';
import { useI18n } from '@/i18n';
import { shuffle } from '@/lib/export';
import { sfx } from '@/lib/sound';
import { useArena, type Team } from './arena';

interface Card { item: ChoiceItem; options: L[]; answer: number }
/** one answered question, for the analysis on the end screen (picked −1 = time ran out) */
export interface Answered { card: Card; picked: number }
const BETS = [10, 20, 30, 40, 50];

/** Options are shuffled per play unless the item keeps a fixed order (years, centuries, lists). */
function deal(items: ChoiceItem[], n: number): Card[] {
  return shuffle(items.filter((x) => x.options.length >= 2 && x.answer >= 0 && x.answer < x.options.length)).slice(0, n).map((item) => {
    if (item.ordered) return { item, options: item.options, answer: item.answer };
    const idx = shuffle(item.options.map((_, i) => i));
    return { item, options: idx.map((i) => item.options[i]), answer: idx.indexOf(item.answer) };
  });
}

/**
 * The shared engine of the question-with-options games. `meta.style` selects the variant:
 * standard / duo (two positions) / list (long texts) / chain (growing points) /
 * auction (bet first) / final (+20 / −10) / blitz (60-second relay per team).
 */
export default function ChoiceGame({ items, meta }: { items: ChoiceItem[]; meta: GameMeta }) {
  const style = meta.style ?? 'standard';
  const [round, setRound] = useState(0);
  const restart = () => setRound((r) => r + 1);
  return style === 'blitz'
    ? <Blitz key={round} items={items} meta={meta} onRestart={restart} />
    : <Quiz key={round} items={items} meta={meta} onRestart={restart} />;
}

function Quiz({ items, meta, onRestart }: { items: ChoiceItem[]; meta: GameMeta; onRestart: () => void }) {
  const { t, tr } = useI18n();
  const arena = useArena();
  const style = meta.style ?? 'standard';
  const deck = useMemo(() => deal(items, meta.rounds ?? (style === 'final' ? 8 : 10)), [items, meta.rounds, style]);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [tried, setTried] = useState<number[]>([]);
  const [timedOut, setTimedOut] = useState(false);
  const [streak, setStreak] = useState(0);
  const [bet, setBet] = useState<number | null>(null);
  const [answeredBy, setAnsweredBy] = useState<Team>(arena.turn);
  const [log, setLog] = useState<Answered[]>([]);
  const card = deck[i];
  const done = i >= deck.length;
  const steal = meta.kind === 'dateduel';
  const needBet = style === 'auction' && bet === null;

  // a new question restarts the question timer
  useEffect(() => { if (!done && !needBet) arena.newQuestion(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [i, needBet]);
  // timer ran out before an answer: reveal and pass the turn
  const seenExpiry = useRef(arena.expiredCount);
  useEffect(() => {
    if (arena.expiredCount === seenExpiry.current) return;
    seenExpiry.current = arena.expiredCount;
    if (done || picked !== null || needBet || arena.mode !== 'question') return;
    setTimedOut(true); setPicked(-1); setStreak(0); setLog((l) => [...l, { card, picked: -1 }]);
    arena.answered(false, 0, { penalty: style === 'auction' ? bet ?? 0 : 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arena.expiredCount]);

  const pts = style === 'chain' ? meta.points * (streak + 1) : style === 'auction' ? bet ?? meta.points : meta.points;
  const choose = (k: number) => {
    if (picked !== null || done || needBet || tried.includes(k)) return;
    const ok = k === card.answer;
    if (!ok && steal && tried.length === 0) {
      // "Sanalar dueli": a miss passes the same question to the other group
      sfx.wrong(); setTried([k]); arena.switchTurn(); arena.newQuestion();
      return;
    }
    setAnsweredBy(arena.turn);
    setPicked(k);
    setLog((l) => [...l, { card, picked: k }]);
    if (ok) sfx.correct(); else sfx.wrong();
    setStreak((s) => (ok ? s + 1 : 0));
    arena.answered(ok, pts, { penalty: style === 'auction' ? bet ?? 0 : style === 'final' ? 10 : 0 });
  };
  const next = () => { setI((x) => x + 1); setPicked(null); setTried([]); setTimedOut(false); setBet(null); };

  // keyboard: 1–4 choose, Enter — next question
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e) => {
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    const n = Number(e.key);
    if (n >= 1 && n <= (card?.options.length ?? 0)) choose(n - 1);
    if (e.key === 'Enter' && picked !== null) next();
  };
  useEffect(() => { const h = (e: KeyboardEvent) => keyRef.current(e); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, []);

  if (done) return <Final onRestart={onRestart} review={log} />;

  const right = picked !== null && picked === card.answer;
  const cols = style === 'duo' || card.options.length === 2 ? 'sm:grid-cols-2' : style === 'list' ? '' : 'sm:grid-cols-2';

  return (
    <div data-choice-game={style}>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-full bg-navy px-3 py-1 font-semibold text-parchment tnum">{t('quiz.question')} {i + 1}/{deck.length}</span>
        <span className="rounded-full bg-bronze-pale px-3 py-1 font-semibold text-bronze-dark">{t('arena.answers')}: {arena.names[picked !== null ? answeredBy : arena.turn]}</span>
        {style === 'chain' && <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-800"><LinkIcon size={14} />{t('arena.chain', { n: streak })} · +{meta.points * (streak + 1)}</span>}
        {style === 'final' && <span className="flex items-center gap-1 rounded-full bg-[#7C2D12] px-3 py-1 font-semibold text-white"><Flag size={14} />+{meta.points} / −10</span>}
        {style === 'auction' && bet !== null && <span className="flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 font-semibold text-amber-900"><Coins size={14} />{t('arena.bet')}: {bet}</span>}
      </div>

      {needBet ? (
        <div className="frame p-6 text-center">
          <Coins size={36} className="mx-auto text-bronze" />
          <p className="mt-2 font-display text-2xl text-navy">{t('arena.placeBet', { team: arena.names[arena.turn] })}</p>
          <p className="mt-1 text-sm text-navy-500">{t('arena.betHint')}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {BETS.map((b) => <button key={b} className="btn-gold !px-5 !py-2.5 !text-lg tnum" onClick={() => setBet(b)}>{b}</button>)}
          </div>
        </div>
      ) : (
        <>
          <div className="frame p-5 sm:p-6">
            <p className="font-display text-xl leading-snug text-navy sm:text-2xl" data-question>{tr(card.item.q)}</p>
          </div>
          <div className={`mt-3 grid gap-2 ${cols}`}>
            {card.options.map((o, k) => {
              const isRight = k === card.answer;
              const show = picked !== null;
              const cls = !show
                ? (tried.includes(k) ? 'border-red-300 bg-red-50 opacity-50' : 'border-parchment-300 bg-parchment-50 hover:border-bronze hover:bg-white')
                : isRight ? 'border-emerald-600 bg-emerald-50' : k === picked || tried.includes(k) ? 'border-red-500 bg-red-50 animate-shake' : 'border-parchment-300 bg-parchment-50 opacity-60';
              return (
                <button key={k} disabled={show || tried.includes(k)} onClick={() => choose(k)} data-option={k}
                  className={`flex items-start gap-3 rounded-xl border-2 px-4 text-left font-semibold text-navy transition ${style === 'duo' ? 'min-h-[110px] py-5 text-lg sm:text-xl' : 'min-h-[64px] py-3.5 text-base sm:text-lg'} ${cls}`}>
                  <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold ${show && isRight ? 'bg-emerald-600 text-white' : 'bg-navy text-parchment'}`}>
                    {style === 'duo' ? String.fromCharCode(65 + k) : k + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    {style === 'duo' && meta.kind === 'whoisright' && <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-bronze-dark">{t('arena.position', { n: k + 1 })}</span>}
                    {tr(o)}
                  </span>
                  {show && isRight && <Check className="shrink-0 text-emerald-700" />}
                  {show && !isRight && (k === picked || tried.includes(k)) && <X className="shrink-0 text-red-600" />}
                </button>
              );
            })}
          </div>
          {picked !== null && (
            <div className={`mt-4 flex flex-wrap items-start gap-3 rounded-xl border-l-4 px-4 py-3 animate-fade-in ${right ? 'border-emerald-600 bg-emerald-50' : 'border-red-500 bg-red-50'}`}>
              <div className="min-w-0 flex-1">
                <p className={`font-semibold ${right ? 'text-emerald-800' : 'text-red-700'}`} role="status">
                  {timedOut ? t('arena.timeUp') : right ? `${t('common.correct')} ${arena.names[answeredBy]} +${pts}` : t('common.wrong')}
                  {!right && <span className="ml-2 text-navy">— {tr(card.options[card.answer])}</span>}
                </p>
                {card.item.explain && tr(card.item.explain) && <p className="mt-1 text-sm text-ink">{tr(card.item.explain)}</p>}
              </div>
              <button className="btn-primary shrink-0" onClick={next}>{t('common.next')}</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** Blitz relay: each group gets one 60-second run of rapid questions. */
function Blitz({ items, meta, onRestart }: { items: ChoiceItem[]; meta: GameMeta; onRestart: () => void }) {
  const { t, tr } = useI18n();
  const arena = useArena();
  const deck = useMemo(() => deal(items, 200), [items]);
  const [phase, setPhase] = useState<'ready' | 'run' | 'done'>('ready');
  const [runs, setRuns] = useState(0);
  const [pos, setPos] = useState(0);
  const [flash, setFlash] = useState<null | boolean>(null);
  const [got, setGot] = useState<[number, number]>([0, 0]);
  const team = arena.turn;
  const card = deck[pos % Math.max(1, deck.length)];

  const endRun = () => {
    const n = runs + 1;
    setRuns(n);
    arena.pause();
    if (n >= 2) setPhase('done'); else { arena.switchTurn(); setPhase('ready'); }
  };
  const seen = useRef(arena.expiredCount);
  useEffect(() => {
    if (arena.expiredCount === seen.current) return;
    seen.current = arena.expiredCount;
    if (phase === 'run') endRun();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arena.expiredCount]);

  const start = () => { setPhase('run'); arena.startRound(meta.timer.sec); };
  const choose = (k: number) => {
    if (phase !== 'run' || flash !== null) return;
    const ok = k === card.answer;
    if (ok) { sfx.correct(); arena.award(meta.points, team); setGot((g) => { const n: [number, number] = [...g]; n[team] += 1; return n; }); } else sfx.wrong();
    setFlash(ok);
    setTimeout(() => { setFlash(null); setPos((p) => p + 1); }, 450);
  };

  if (phase === 'done') return <Final onRestart={onRestart} extra={`${arena.names[0]}: ${got[0]} · ${arena.names[1]}: ${got[1]}`} />;
  if (phase === 'ready') {
    return (
      <div className="frame p-6 text-center">
        <p className="kicker">{t('arena.blitzRun', { n: runs + 1 })}</p>
        <p className="mt-2 font-display text-3xl text-navy">{arena.names[team]}</p>
        <p className="mt-1 text-sm text-navy-500">{t('arena.blitzHint', { n: meta.timer.sec })}</p>
        <button className="btn-gold mt-5 !px-6 !py-3 !text-lg" onClick={start} data-blitz-start><Play size={18} />{t('arena.blitzStart', { n: meta.timer.sec })}</button>
      </div>
    );
  }
  return (
    <div data-choice-game="blitz">
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-full bg-navy px-3 py-1 font-semibold text-parchment">{arena.names[team]}</span>
        <span className="rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-800 tnum">{t('arena.correctCount')}: {got[team]}</span>
        <span className="flex-1" />
        <button className="btn-outline !py-1" onClick={endRun}><Square size={14} />{t('arena.stopRun')}</button>
      </div>
      <div className={`frame p-5 transition sm:p-6 ${flash === true ? 'ring-4 ring-emerald-400' : flash === false ? 'ring-4 ring-red-400' : ''}`}>
        <p className="font-display text-xl leading-snug text-navy sm:text-2xl" data-question>{tr(card.item.q)}</p>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {card.options.map((o, k) => (
          <button key={`${pos}-${k}`} onClick={() => choose(k)} data-option={k}
            className={`flex items-start gap-3 rounded-xl border-2 px-4 py-3 text-left font-semibold text-navy transition ${flash !== null && k === card.answer ? 'border-emerald-600 bg-emerald-50' : 'border-parchment-300 bg-parchment-50 hover:border-bronze'}`}>
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-navy text-sm font-bold text-parchment">{k + 1}</span>{tr(o)}
          </button>
        ))}
      </div>
    </div>
  );
}

/** End screen shared by the arena-driven games. */
export function Final({ onRestart, extra, review }: { onRestart: () => void; extra?: string; review?: Answered[] }) {
  const { t, tr } = useI18n();
  const a = useArena();
  const w = a.scores[0] === a.scores[1] ? -1 : a.scores[0] > a.scores[1] ? 0 : 1;
  return (
    <div className="flex flex-col items-center py-8 text-center animate-pop" data-game-over>
      <Trophy size={64} className="text-bronze-light" />
      <p className="mt-3 font-display text-3xl font-semibold text-navy sm:text-4xl">{w === -1 ? t('games.truefalse.draw') : t('games.truefalse.winner', { team: a.names[w] })}</p>
      <p className="tnum mt-2 font-crest text-2xl text-bronze">{a.names[0]} {a.scores[0]} : {a.scores[1]} {a.names[1]}</p>
      {extra && <p className="mt-1 text-sm text-navy-500">{extra}</p>}
      {review && review.length > 0 && (
        <p className="mt-2 font-semibold text-navy" data-review-total>{t('games.resultLine', { ok: review.filter((r) => r.picked === r.card.answer).length, n: review.length })}</p>
      )}
      <button className="btn-gold mt-6" onClick={onRestart}>{t('common.restart')}</button>
      {review && review.length > 0 && (
        <div className="mt-8 w-full max-w-3xl text-left" data-review>
          <p className="label">{t('games.review')}</p>
          <ol className="grid gap-2">
            {review.map(({ card, picked }, k) => {
              const ok = picked === card.answer;
              return (
                <li key={k} className={`rounded-xl border-l-4 bg-parchment-50 px-4 py-3 ${ok ? 'border-emerald-600' : 'border-red-500'}`} data-review-item={ok ? 'ok' : 'bad'}>
                  <p className="flex items-start gap-2 font-semibold text-navy">
                    {ok ? <Check size={18} className="mt-0.5 shrink-0 text-emerald-700" /> : <X size={18} className="mt-0.5 shrink-0 text-red-600" />}
                    <span>{k + 1}. {tr(card.item.q)}</span>
                  </p>
                  <p className="mt-1 pl-6 text-sm text-emerald-800">{t('games.rightAnswer')}: <b>{tr(card.options[card.answer])}</b></p>
                  {!ok && picked >= 0 && <p className="pl-6 text-sm text-red-700">{t('games.yourAnswer')}: {tr(card.options[picked])}</p>}
                  {!ok && picked < 0 && <p className="pl-6 text-sm text-red-700">{t('arena.timeUp')}</p>}
                  {card.item.explain && tr(card.item.explain) && <p className="mt-1 pl-6 text-sm text-ink">{tr(card.item.explain)}</p>}
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </div>
  );
}
