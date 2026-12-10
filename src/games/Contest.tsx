import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ArrowRight, Check, ChevronRight, Crown, Flag, Gauge, Gavel, Hand, KeyRound, Lightbulb, MapPin, Maximize2, Medal, Minimize2, PackageOpen, Play,
  RotateCcw, SkipForward, Swords, ThumbsDown, ThumbsUp, Trophy, UserRound, Users, X,
} from 'lucide-react';
import type { L, Resource } from '@/data/types';
import { LEVELS, pointsFor, type GameMeta, type Level } from '@/data/gameMeta';
import { useI18n } from '@/i18n';
import { shuffle } from '@/lib/export';
import { GameIcon } from './icons';

/* ───────────────────────── pure helpers (unit-tested) ───────────────────────── */

/** One question as every mechanic plays it. True / false statements become two options. */
export interface Item { q: L; options: L[]; answer: number; explain?: L; hints?: L[]; ordered?: boolean; tf?: boolean }

/** Easy level: one wrong option of a 4+ option question is taken away (order kept). */
export function easier(x: Item): Item {
  if (x.tf || x.options.length < 4) return x;
  const wrong = x.options.map((_, i) => i).filter((i) => i !== x.answer);
  const drop = wrong[Math.floor(Math.random() * wrong.length)];
  const keep = x.options.map((_, i) => i).filter((i) => i !== drop);
  return { ...x, options: keep.map((i) => x.options[i]), answer: keep.indexOf(x.answer) };
}

/** Questions of a material in a fresh random order; options shuffled unless their order matters. */
export function buildDeck(r: Resource, random = true, level: Level = 'medium'): Item[] {
  const deck = rawDeck(r, random);
  return level === 'easy' ? deck.map(easier) : deck;
}
function rawDeck(r: Resource, random: boolean): Item[] {
  const mix = <X,>(a: X[]) => (random ? shuffle(a) : a);
  if (r.game === 'tfblitz') {
    return mix((r.statements ?? []).map((s) => ({ q: s.text, options: [], answer: s.isTrue ? 0 : 1, explain: s.explain, tf: true })));
  }
  return mix((r.rounds ?? []).filter((x) => x.options.length >= 2).map((x) => {
    if (x.ordered || !random) return { ...x };
    const order = shuffle(x.options.map((_, i) => i));
    return { ...x, options: order.map((i) => x.options[i]), answer: order.indexOf(x.answer) };
  }));
}

/** Solo verdict by share of correct answers. */
export const verdictOf = (right: number, total: number): 'great' | 'good' | 'try' => {
  const k = total > 0 ? right / total : 0;
  return k >= 0.8 ? 'great' : k >= 0.5 ? 'good' : 'try';
};

/** Places for the final ranking: equal scores share a place (1, 1, 2 …). */
export function placesOf(scores: number[]): { player: number; score: number; place: number }[] {
  const sorted = scores.map((score, player) => ({ player, score })).sort((a, b) => b.score - a.score || a.player - b.player);
  let place = 0; let last = Number.NaN;
  return sorted.map((x) => { if (x.score !== last) { place += 1; last = x.score; } return { ...x, place }; });
}

/* ───────────────────────── settings ───────────────────────── */

type Mode = 'turn' | 'buzz';
type Who = 'pupil' | 'team';
type Count = 1 | 2 | 3;
interface Setup { count: Count; names: string[]; mode: Mode; who: Who; level: Level }
const KEY = 'tarixnoma.contest';
const loadSetup = (): Setup => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Setup | null;
    if (s && [1, 2, 3].includes(s.count) && Array.isArray(s.names)) {
      return { count: s.count, names: [0, 1, 2].map((i) => String(s.names[i] ?? '').slice(0, 24)), mode: s.mode === 'buzz' ? 'buzz' : 'turn', who: s.who === 'team' ? 'team' : 'pupil', level: LEVELS.includes(s.level) ? s.level : 'medium' };
    }
  } catch { /* storage blocked */ }
  return { count: 2, names: ['', '', ''], mode: 'turn', who: 'pupil', level: 'medium' };
};
const saveSetup = (s: Setup) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } };

/** player colours: card, chip and pawn */
const TONE = [
  { ring: 'ring-sky-400', bg: 'bg-sky-600', soft: 'bg-sky-50', text: 'text-sky-800', border: 'border-sky-500' },
  { ring: 'ring-rose-400', bg: 'bg-rose-600', soft: 'bg-rose-50', text: 'text-rose-800', border: 'border-rose-500' },
  { ring: 'ring-emerald-400', bg: 'bg-emerald-600', soft: 'bg-emerald-50', text: 'text-emerald-800', border: 'border-emerald-500' },
];
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const LEVEL_KEY: Record<Level, string> = { easy: 'contest.levelEasy', medium: 'contest.levelMedium', hard: 'contest.levelHard' };
const LEVEL_TONE: Record<Level, string> = { easy: 'bg-emerald-600', medium: 'bg-amber-600', hard: 'bg-red-700' };

/* ───────────────────────── the contest frame ───────────────────────── */

export default function Contest({ r, meta }: { r: Resource; meta: GameMeta }) {
  const { t, tr, lang, setLang } = useI18n();
  const [setup, setSetup] = useState<Setup>(loadSetup);
  const [phase, setPhase] = useState<'setup' | 'play' | 'end'>('setup');
  const [deck, setDeck] = useState<Item[]>([]);
  const [qi, setQi] = useState(0);
  const [scores, setScores] = useState<number[]>([0, 0, 0]);
  const [rights, setRights] = useState<number[]>([0, 0, 0]);
  const [turn, setTurn] = useState(0);
  /** buzz mode: who answers the current question (turn mode: always `turn`) */
  const [answering, setAnswering] = useState<number | null>(null);
  const [locked, setLocked] = useState<number[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const [status, setStatus] = useState<'ask' | 'right' | 'wrong' | 'retry' | 'reveal'>('ask');
  const [hints, setHints] = useState(1);
  const [full, setFull] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const n = setup.count;
  const solo = n === 1;
  /** a solo game always runs "in turn" — there is nobody to buzz */
  const mode: Mode = solo ? 'turn' : setup.mode;
  const pts = pointsFor(setup.level);
  const levelName = t(LEVEL_KEY[setup.level]);
  const nameOf = useCallback((i: number) => setup.names[i]?.trim() || t(setup.who === 'team' && setup.count > 1 ? 'contest.team' : 'contest.pupil', { n: i + 1 }), [setup, t]);
  const item = deck[qi];
  const active = mode === 'turn' ? turn : answering;
  const done = status === 'right' || status === 'wrong' || status === 'reveal';

  const resetQuestion = () => { setAnswering(null); setLocked([]); setPicked(null); setStatus('ask'); setHints(1); };
  const start = () => {
    saveSetup(setup);
    setDeck(buildDeck(r, true, setup.level)); setQi(0); setScores([0, 0, 0]); setRights([0, 0, 0]); setTurn(0); resetQuestion(); setPhase('play');
  };
  const restart = () => start();

  const choose = (opt: number) => {
    if (!item || done || status === 'retry' || active === null || active === undefined) return;
    setPicked(opt);
    if (opt === item.answer) {
      setScores((s) => s.map((v, i) => (i === active ? v + pts : v)));
      setRights((s) => s.map((v, i) => (i === active ? v + 1 : v)));
      setStatus('right');
    } else if (mode === 'buzz') {
      const nextLocked = [...locked, active];
      setLocked(nextLocked);
      setAnswering(null);
      setStatus(nextLocked.length >= n ? 'reveal' : 'retry');
    } else setStatus('wrong');
  };
  const buzz = (p: number) => {
    if (mode !== 'buzz' || done || locked.includes(p)) return;
    setAnswering(p); setPicked(null); setStatus('ask');
  };
  const skip = () => { if (!done) { setPicked(null); setStatus('reveal'); } };
  const next = () => {
    if (qi + 1 >= deck.length) { setPhase('end'); return; }
    setQi((i) => i + 1); setTurn((v) => (v + 1) % n); resetQuestion();
  };

  // keyboard: 1–3 = who answers (buzz), A–D = option, Enter = next
  const keys = useRef({ choose, buzz, next, done, phase }); keys.current = { choose, buzz, next, done, phase };
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (!el || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || keys.current.phase !== 'play') return;
      const k = e.key.toUpperCase();
      if (/^[1-3]$/.test(k)) keys.current.buzz(Number(k) - 1);
      else if (LETTERS.slice(0, 4).includes(k)) keys.current.choose(LETTERS.indexOf(k));
      else if (k === 'ENTER' && keys.current.done) keys.current.next();
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  useEffect(() => {
    const on = () => { if (!document.fullscreenElement) setFull(false); };
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);
  const toggleFull = () => {
    if (full) { if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); setFull(false); return; }
    setFull(true);
    void ref.current?.requestFullscreen?.().catch(() => { /* CSS fallback stays on */ });
  };

  return (
    <div ref={ref} data-game-shell={meta.kind} data-contest={meta.kind} data-phase={phase} data-projector={full || undefined}
      className={full ? 'fixed inset-0 z-[90] overflow-auto bg-parchment p-4 sm:p-8' : ''}>
      {/* header: game, rules, level, language, restart, full screen */}
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-parchment-300 bg-gradient-to-r from-parchment-50 to-bronze-pale/60 px-4 py-3">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-navy text-bronze-light shadow-card"><GameIcon kind={meta.kind} size={24} /></span>
        <div className="min-w-0 flex-1">
          <div className="font-display text-2xl font-semibold text-navy sm:text-[28px]">{tr(meta.title)}</div>
          <p className="text-[15px] leading-snug text-ink/80" data-rules>{tr(meta.rules)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 rounded-full ${LEVEL_TONE[setup.level]} px-3 py-1.5 text-base font-bold text-white shadow-card`} data-contest-level={setup.level} data-points={pts}>
            <Gauge size={18} />{t('contest.badge', { level: levelName, p: pts })}
          </span>
          <div className="flex overflow-hidden rounded-lg border border-parchment-400 bg-white" role="group" aria-label={t('contest.language')} data-contest-lang>
            {([['uz', 'UZ'], ['kaa', 'QQ'], ['ru', 'RU']] as const).map(([l, label]) => (
              <button key={l} type="button" onClick={() => setLang(l)} aria-pressed={lang === l} data-contest-lang-btn={l}
                className={`px-2.5 py-2 text-sm font-bold transition ${lang === l ? 'bg-navy text-bronze-light' : 'text-navy hover:bg-parchment-100'}`}>{label}</button>
            ))}
          </div>
          {phase !== 'setup' && <button className="btn-outline" onClick={restart} data-contest-restart><RotateCcw size={18} />{t('contest.restart')}</button>}
          <button className="btn-ghost" onClick={toggleFull} aria-label={t('contest.fullscreen')} title={t('contest.fullscreen')}>{full ? <Minimize2 size={20} /> : <Maximize2 size={20} />}</button>
        </div>
      </div>

      <div className={full ? 'mx-auto max-w-6xl' : ''}>
        {phase === 'setup' && <SetupScreen setup={setup} onChange={setSetup} onStart={start} total={buildDeck(r, false).length} />}

        {phase === 'play' && item && (
          <>
            {solo
              ? <SoloBar name={nameOf(0)} score={scores[0]} right={rights[0]} asked={qi + (done ? 1 : 0)} />
              : <Scoreboard n={n} nameOf={nameOf} scores={scores} active={active ?? null} locked={locked} mode={mode} canBuzz={!done} onBuzz={buzz} />}
            {meta.kind === 'chronorace' && <RaceTrack n={n} nameOf={nameOf} rights={rights} total={deck.length} />}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full bg-navy px-3 py-1 font-display text-lg font-semibold text-parchment" data-contest-progress>{t('contest.question', { i: qi + 1, n: deck.length })}</span>
              {!solo && <span className="text-lg font-semibold text-navy" data-contest-turn>
                {mode === 'turn' || answering !== null
                  ? <span className="inline-flex items-center gap-2"><Hand size={20} className="text-bronze" />{t('contest.turnOf', { name: nameOf(active ?? 0) })}</span>
                  : <span className="inline-flex items-center gap-2 text-bronze-dark"><Users size={20} />{t('contest.whoFirst')}</span>}
              </span>}
            </div>

            <div key={qi} className="mt-3 animate-slide-up">
              <Board kind={meta.kind} item={item} lot={qi + 1} picked={picked} status={status} hints={setup.level === 'easy' ? Math.max(2, hints) : hints} onHint={() => setHints((h) => h + 1)}
                canAnswer={!done && status !== 'retry' && active !== null} onChoose={choose} />
            </div>

            {/* feedback & navigation */}
            {status === 'retry' && (
              <div className="mt-4 animate-fade-in rounded-2xl border-2 border-red-500 bg-red-50 p-4 text-xl font-semibold text-red-800" data-contest-feedback="retry">
                <X size={22} className="mr-2 inline" />{t('contest.retry', { name: nameOf(locked[locked.length - 1]) })}
              </div>
            )}
            {done && (
              <div className={`mt-4 animate-pop rounded-2xl border-2 p-4 ${status === 'right' ? 'border-emerald-600 bg-emerald-50' : 'border-red-500 bg-red-50'}`} data-contest-feedback={status}>
                <div className={`flex flex-wrap items-center gap-2 text-2xl font-bold ${status === 'right' ? 'text-emerald-800' : 'text-red-800'}`}>
                  {status === 'right' ? <Check size={28} /> : <X size={28} />}
                  {status === 'right' ? (solo ? t('contest.rightSolo', { p: pts }) : t('contest.right', { name: nameOf(active ?? 0), p: pts })) : t('contest.answerWas', { a: item.tf ? t(item.answer === 0 ? 'contest.yes' : 'contest.no') : tr(item.options[item.answer]) })}
                </div>
                {item.explain && tr(item.explain) && <p className="mt-2 text-lg leading-relaxed text-ink sm:text-xl" data-contest-explain>{tr(item.explain)}</p>}
              </div>
            )}
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              {!done && <button className="btn-ghost text-base" onClick={skip} data-contest-skip><SkipForward size={18} />{t('contest.skip')}</button>}
              {done && <button className="btn-gold px-6 py-3 text-xl" onClick={next} data-contest-next>{qi + 1 >= deck.length ? <><Trophy size={22} />{t('contest.finish')}</> : <>{t('contest.next')}<ChevronRight size={22} /></>}</button>}
            </div>
          </>
        )}

        {phase === 'end' && (solo
          ? <SoloResult name={nameOf(0)} score={scores[0]} right={rights[0]} total={deck.length} max={deck.length * pts} onAgain={start} onSetup={() => setPhase('setup')} />
          : <Podium n={n} nameOf={nameOf} scores={scores} rights={rights} total={deck.length} max={deck.length * pts} onAgain={start} onSetup={() => setPhase('setup')} />)}
      </div>
    </div>
  );
}

/* ───────────────────────── setup ───────────────────────── */

function SetupScreen({ setup, onChange, onStart, total }: { setup: Setup; onChange: (s: Setup) => void; onStart: () => void; total: number }) {
  const { t } = useI18n();
  const set = (p: Partial<Setup>) => onChange({ ...setup, ...p });
  const solo = setup.count === 1;
  const Seg = ({ on, onClick, children, data }: { on: boolean; onClick: () => void; children: ReactNode; data?: string }) => (
    <button type="button" onClick={onClick} aria-pressed={on} data-setup={data}
      className={`flex items-center justify-center gap-2 rounded-xl border-2 px-4 py-3 text-lg font-semibold transition ${on ? 'border-navy bg-navy text-parchment shadow-card' : 'border-parchment-300 bg-white text-navy hover:border-bronze'}`}>
      {children}
    </button>
  );
  return (
    <div className="mx-auto max-w-3xl animate-fade-in rounded-2xl border border-parchment-300 bg-white p-5 shadow-card sm:p-7" data-contest-setup>
      <h3 className="font-display text-2xl font-semibold text-navy">{t('contest.setupTitle')}</h3>
      <p className="mt-1 text-navy-500">{t('contest.setupHint', { n: total })}</p>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div>
          <span className="label">{t('contest.howMany')}</span>
          <div className="grid grid-cols-3 gap-2">
            {([1, 2, 3] as const).map((c) => <Seg key={c} on={setup.count === c} onClick={() => set({ count: c })} data={`count-${c}`}>{c === 1 ? <UserRound size={20} /> : <Users size={20} />}{c}</Seg>)}
          </div>
        </div>
        {solo ? (
          <div className="flex items-center rounded-xl bg-parchment-100 px-4 py-3 text-navy" data-solo-hint>{t('contest.soloHint')}</div>
        ) : <div>
          <span className="label">{t('contest.who')}</span>
          <div className="grid grid-cols-2 gap-2">
            <Seg on={setup.who === 'pupil'} onClick={() => set({ who: 'pupil' })} data="who-pupil"><UserRound size={20} />{t('contest.pupils')}</Seg>
            <Seg on={setup.who === 'team'} onClick={() => set({ who: 'team' })} data="who-team"><Users size={20} />{t('contest.teams')}</Seg>
          </div>
        </div>}
      </div>

      <div className="mt-4">
        <span className="label">{t('contest.level')}</span>
        <div className="grid grid-cols-3 gap-2">
          {LEVELS.map((l) => (
            <Seg key={l} on={setup.level === l} onClick={() => set({ level: l })} data={`level-${l}`}>
              <span className="flex flex-col items-center leading-tight"><span>{t(LEVEL_KEY[l])}</span><span className="text-base font-bold opacity-80">+{pointsFor(l)}</span></span>
            </Seg>
          ))}
        </div>
        <p className="mt-2 text-sm text-navy-500" data-level-hint>{t('contest.levelHint', { level: t(LEVEL_KEY[setup.level]), p: pointsFor(setup.level) })}{setup.level === 'easy' ? ` ${t('contest.easyNote')}` : ''}</p>
      </div>

      <div className="mt-4">
        <span className="label">{solo ? t('contest.soloName') : t('contest.names')}</span>
        <div className={`grid gap-2 ${setup.count === 3 ? 'sm:grid-cols-3' : setup.count === 2 ? 'sm:grid-cols-2' : ''}`}>
          {Array.from({ length: setup.count }, (_, i) => (
            <label key={i} className={`flex items-center gap-2 rounded-xl border-2 ${TONE[i].border} bg-white px-3 py-2`}>
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${TONE[i].bg} font-bold text-white`}>{i + 1}</span>
              <input className="min-w-0 flex-1 bg-transparent text-lg font-semibold text-navy outline-none placeholder:text-navy-300" maxLength={24} data-setup-name={i}
                value={setup.names[i]} onChange={(e) => set({ names: setup.names.map((x, j) => (j === i ? e.target.value : x)) })}
                placeholder={t(setup.who === 'team' && !solo ? 'contest.team' : 'contest.pupil', { n: i + 1 })} aria-label={t('contest.nameOf', { n: i + 1 })} />
            </label>
          ))}
        </div>
      </div>

      {!solo && <div className="mt-4">
        <span className="label">{t('contest.mode')}</span>
        <div className="grid gap-2 sm:grid-cols-2">
          <Seg on={setup.mode === 'turn'} onClick={() => set({ mode: 'turn' })} data="mode-turn"><RotateCcw size={20} />{t('contest.modeTurn')}</Seg>
          <Seg on={setup.mode === 'buzz'} onClick={() => set({ mode: 'buzz' })} data="mode-buzz"><Hand size={20} />{t('contest.modeBuzz')}</Seg>
        </div>
        <p className="mt-2 text-sm text-navy-500">{setup.mode === 'turn' ? t('contest.modeTurnHint') : t('contest.modeBuzzHint')}</p>
      </div>}

      <div className="mt-6 text-center">
        <button className="btn-gold px-10 py-3.5 text-xl" onClick={onStart} data-contest-start><Play size={22} />{t('contest.start')}</button>
      </div>
    </div>
  );
}

/* ───────────────────────── scoreboard & race track ───────────────────────── */

function Scoreboard({ n, nameOf, scores, active, locked, mode, canBuzz, onBuzz }: {
  n: number; nameOf: (i: number) => string; scores: number[]; active: number | null; locked: number[]; mode: Mode; canBuzz: boolean; onBuzz: (i: number) => void;
}) {
  const { t } = useI18n();
  return (
    <div className={`grid gap-3 ${n === 3 ? 'grid-cols-3' : 'grid-cols-2'}`} data-scoreboard>
      {Array.from({ length: n }, (_, i) => {
        const on = active === i; const out = locked.includes(i);
        const buzzable = mode === 'buzz' && canBuzz && !out;
        return (
          <button key={i} type="button" onClick={() => onBuzz(i)} disabled={!buzzable} data-player={i} data-active={on || undefined} data-locked={out || undefined}
            className={`relative overflow-hidden rounded-2xl border-2 px-3 py-3 text-left transition sm:px-4 ${TONE[i].border} ${on ? `${TONE[i].soft} ring-4 ${TONE[i].ring} scale-[1.02]` : 'bg-white'} ${out ? 'opacity-50' : ''} ${buzzable ? 'cursor-pointer hover:shadow-lift' : 'cursor-default'}`}>
            <div className="flex items-center gap-2">
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${TONE[i].bg} text-lg font-bold text-white`}>{i + 1}</span>
              <span className={`min-w-0 flex-1 truncate text-lg font-bold sm:text-xl ${TONE[i].text}`} data-player-name>{nameOf(i)}</span>
              {on && <span className={`rounded-full ${TONE[i].bg} px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white`}>{t('contest.now')}</span>}
            </div>
            <div className="mt-1 flex items-end justify-between">
              <span className="font-display text-4xl font-bold leading-none text-navy sm:text-5xl" data-player-score>{scores[i]}</span>
              {buzzable && <span className="text-sm font-semibold text-navy-500">{t('contest.buzz')} · {i + 1}</span>}
            </div>
          </button>
        );
      })}
    </div>
  );
}

function RaceTrack({ n, nameOf, rights, total }: { n: number; nameOf: (i: number) => string; rights: number[]; total: number }) {
  return (
    <div className="mt-3 space-y-1.5 rounded-2xl border border-parchment-300 bg-parchment-50 p-3" data-race>
      {Array.from({ length: n }, (_, i) => {
        const pct = Math.min(100, (rights[i] / Math.max(1, total)) * 100);
        return (
          <div key={i} className="flex items-center gap-2">
            <span className="w-24 truncate text-sm font-semibold text-navy sm:w-32">{nameOf(i)}</span>
            <div className="relative h-7 flex-1 rounded-full bg-[repeating-linear-gradient(90deg,#E7DAC3_0_2px,transparent_2px_10%)] ring-1 ring-parchment-300">
              <span className={`absolute top-1/2 grid h-7 w-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full ${TONE[i].bg} text-xs font-bold text-white shadow-card transition-all duration-500`} style={{ left: `calc(${pct}% * 0.94 + 3%)` }}>{i + 1}</span>
            </div>
            <Flag size={18} className="text-bronze" />
          </div>
        );
      })}
    </div>
  );
}

/* ───────────────────────── one question, drawn per mechanic ───────────────────────── */

function Board({ kind, item, lot, picked, status, hints, onHint, canAnswer, onChoose }: {
  kind: GameMeta['kind']; item: Item; lot: number; picked: number | null; status: string; hints: number; onHint: () => void; canAnswer: boolean; onChoose: (i: number) => void;
}) {
  const { t, tr } = useI18n();
  const reveal = status === 'right' || status === 'wrong' || status === 'reveal';
  const tone = (i: number) => {
    if (reveal && i === item.answer) return 'border-emerald-600 bg-emerald-50 text-emerald-900 ring-4 ring-emerald-200';
    if (picked === i && i !== item.answer) return 'border-red-500 bg-red-50 text-red-900 animate-shake';
    return 'border-parchment-300 bg-white text-ink hover:border-bronze hover:shadow-card';
  };
  const opt = (i: number, body: ReactNode, extra = '') => (
    <button key={i} type="button" onClick={() => onChoose(i)} disabled={!canAnswer} data-option={i} data-correct={reveal && i === item.answer ? 'true' : undefined}
      className={`flex min-h-[68px] w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left text-xl font-semibold leading-snug transition disabled:cursor-default sm:text-2xl ${tone(i)} ${extra}`}>
      {body}
    </button>
  );
  const letter = (i: number) => <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-navy font-display text-lg font-bold text-parchment">{LETTERS[i]}</span>;
  const question = (icon: ReactNode, label: string, text: string, cls = '') => (
    <div className={`rounded-2xl border-2 border-navy/10 bg-white p-5 shadow-card sm:p-7 ${cls}`}>
      <div className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-bronze-dark">{icon}{label}</div>
      <div className="font-display text-2xl font-semibold leading-snug text-navy sm:text-[32px]" data-contest-q>{text}</div>
    </div>
  );

  if (kind === 'tfblitz') {
    return (
      <div>
        {question(<Lightbulb size={16} />, t('contest.statement'), tr(item.q))}
        <div className="mt-4 grid grid-cols-2 gap-4">
          {[0, 1].map((i) => {
            const ok = reveal && item.answer === i; const bad = picked === i && i !== item.answer;
            const base = i === 0 ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-red-700 hover:bg-red-800';
            return (
              <button key={i} type="button" onClick={() => onChoose(i)} disabled={!canAnswer} data-option={i} data-tf={i === 0 ? 'true' : 'false'} data-correct={ok ? 'true' : undefined}
                className={`flex min-h-[96px] items-center justify-center gap-3 rounded-2xl text-3xl font-bold text-white shadow-card transition disabled:cursor-default ${reveal && !ok ? 'bg-navy-300' : base} ${ok ? 'ring-8 ring-emerald-200' : ''} ${bad ? 'animate-shake ring-8 ring-red-200' : ''}`}>
                {i === 0 ? <ThumbsUp size={34} /> : <ThumbsDown size={34} />}{i === 0 ? t('contest.yes') : t('contest.no')}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (kind === 'chronorace') {
    return (
      <div>
        <div className="mb-3 text-center font-display text-2xl font-semibold text-navy sm:text-3xl" data-contest-q>{tr(item.q)}</div>
        <div className="grid items-stretch gap-3 sm:grid-cols-[1fr_auto_1fr]">
          {opt(0, <span className="w-full text-center">{tr(item.options[0])}</span>, 'min-h-[140px] justify-center')}
          <span className="grid place-items-center font-crest text-3xl font-bold text-bronze">VS</span>
          {opt(1, <span className="w-full text-center">{tr(item.options[1])}</span>, 'min-h-[140px] justify-center')}
        </div>
      </div>
    );
  }

  if (kind === 'auction') {
    return (
      <div>
        <div className="relative rounded-2xl border-2 border-bronze/40 bg-gradient-to-br from-bronze-pale to-white p-5 shadow-card sm:p-7">
          <div className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-bronze-dark"><Gavel size={16} />{t('contest.lot', { n: lot })}</div>
          <div className="font-display text-2xl font-semibold leading-snug text-navy sm:text-[32px]" data-contest-q>{tr(item.q)}</div>
          {status === 'right' && <span className="absolute right-4 top-4 rotate-[-8deg] animate-pop rounded-lg border-4 border-emerald-600 px-3 py-1 font-crest text-xl font-bold text-emerald-700 sm:text-2xl" data-sold>{t('contest.sold')}</span>}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {item.options.map((o, i) => opt(i, <span className="w-full text-center font-crest text-2xl sm:text-3xl">{tr(o)}</span>, 'justify-center'))}
        </div>
      </div>
    );
  }

  if (kind === 'mystery') {
    const hs = item.hints ?? [];
    const shown = reveal ? hs.length : Math.min(hints, hs.length);
    return (
      <div>
        <div className="rounded-2xl border-2 border-navy/10 bg-white p-5 shadow-card sm:p-6">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-bronze-dark"><PackageOpen size={18} />{tr(item.q)}</div>
          <ol className="space-y-2">
            {hs.map((h, i) => (
              <li key={i} data-hint={i} data-open={i < shown || undefined}
                className={`flex items-center gap-3 rounded-xl px-4 py-3 text-xl font-semibold transition sm:text-2xl ${i < shown ? 'animate-fade-in bg-bronze-pale text-navy' : 'bg-parchment-200 text-navy-300'}`}>
                <KeyRound size={20} className="shrink-0 text-bronze" /><span>{i < shown ? tr(h) : t('contest.hintLocked', { n: i + 1 })}</span>
              </li>
            ))}
          </ol>
          {!reveal && shown < hs.length && <button type="button" className="btn-outline mt-3" onClick={onHint} data-contest-hint><Lightbulb size={18} />{t('contest.nextHint')}</button>}
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">{item.options.map((o, i) => opt(i, <>{letter(i)}<span>{tr(o)}</span></>))}</div>
      </div>
    );
  }

  if (kind === 'causes') {
    return (
      <div className="grid gap-4 lg:grid-cols-[1fr_auto_1.2fr] lg:items-center">
        {question(<Crown size={16} />, t('contest.cause'), tr(item.q), 'border-bronze/30')}
        <ArrowRight size={40} className="mx-auto rotate-90 text-bronze lg:rotate-0" />
        <div className="space-y-3">
          <div className="text-sm font-bold uppercase tracking-wider text-bronze-dark">{t('contest.effect')}</div>
          {item.options.map((o, i) => opt(i, <>{letter(i)}<span>{tr(o)}</span></>))}
        </div>
      </div>
    );
  }

  if (kind === 'place') {
    const spots = [['12%', '18%'], ['58%', '12%'], ['20%', '60%'], ['64%', '58%'], ['40%', '36%']];
    return (
      <div>
        {question(<MapPin size={16} />, t('contest.where'), tr(item.q))}
        <div className="relative mt-4 hidden h-[340px] overflow-hidden rounded-2xl border-2 border-bronze/30 bg-[radial-gradient(circle_at_30%_30%,#F2EADD,#E7DAC3_60%,#D6C3A1)] sm:block" data-map>
          <svg className="absolute inset-0 h-full w-full opacity-40" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden>
            <path d="M5 20 Q20 5 40 12 T75 10 Q95 15 92 35 T70 55 Q50 52 35 56 T8 45 Q2 32 5 20Z" fill="#FAF6F0" stroke="#B45309" strokeWidth=".4" />
            <path d="M0 30 H100 M50 0 V60" stroke="#B45309" strokeWidth=".15" strokeDasharray="1 1" />
          </svg>
          {item.options.map((o, i) => (
            <button key={i} type="button" onClick={() => onChoose(i)} disabled={!canAnswer} data-option={i} data-correct={reveal && i === item.answer ? 'true' : undefined}
              style={{ left: spots[i % spots.length][0], top: spots[i % spots.length][1] }}
              className={`absolute flex items-center gap-2 rounded-2xl border-2 px-3 py-2 text-lg font-bold shadow-card transition disabled:cursor-default ${tone(i)}`}>
              <MapPin size={24} className={reveal && i === item.answer ? 'text-emerald-600' : 'text-red-600'} />{tr(o)}
            </button>
          ))}
        </div>
        <div className="mt-3 grid gap-3 sm:hidden">{item.options.map((o, i) => opt(i, <><MapPin size={22} className="shrink-0 text-red-600" /><span>{tr(o)}</span></>))}</div>
      </div>
    );
  }

  // duel (default)
  return (
    <div>
      {question(<Swords size={16} />, t('contest.duelQ'), tr(item.q))}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">{item.options.map((o, i) => opt(i, <>{letter(i)}<span>{tr(o)}</span></>))}</div>
    </div>
  );
}

/* ───────────────────────── final ranking ───────────────────────── */

function Podium({ n, nameOf, scores, rights, total, max, onAgain, onSetup }: {
  n: number; nameOf: (i: number) => string; scores: number[]; rights: number[]; total: number; max: number; onAgain: () => void; onSetup: () => void;
}) {
  const { t } = useI18n();
  const ranking = useMemo(() => placesOf(scores.slice(0, n)), [scores, n]);
  const medal = ['bg-gradient-to-b from-amber-300 to-amber-500', 'bg-gradient-to-b from-slate-200 to-slate-400', 'bg-gradient-to-b from-orange-300 to-orange-600'];
  const height = ['h-44', 'h-32', 'h-24'];
  // classic podium order on screen: 2nd, 1st, 3rd
  const visual = n === 3 ? [ranking[1], ranking[0], ranking[2]] : [ranking[1], ranking[0]];
  return (
    <div className="animate-fade-in rounded-2xl border border-parchment-300 bg-white p-5 text-center shadow-card sm:p-8" data-podium>
      <Trophy size={44} className="mx-auto text-amber-500" />
      <h3 className="mt-2 font-display text-3xl font-bold text-navy">{t('contest.results')}</h3>
      <div className="mx-auto mt-6 flex max-w-2xl items-end justify-center gap-3 sm:gap-5">
        {visual.map((x) => (
          <div key={x.player} className="flex w-1/3 flex-col items-center" data-place={x.place} data-place-player={x.player}>
            <span className={`mb-2 grid h-10 w-10 place-items-center rounded-full ${TONE[x.player].bg} text-lg font-bold text-white`}>{x.player + 1}</span>
            <span className="max-w-full truncate text-lg font-bold text-navy sm:text-xl">{nameOf(x.player)}</span>
            <span className="font-display text-3xl font-bold text-navy">{x.score}</span>
            <div className={`mt-2 flex w-full animate-slide-up flex-col items-center justify-start rounded-t-2xl pt-3 text-white shadow-lift ${medal[Math.min(2, x.place - 1)]} ${height[Math.min(2, x.place - 1)]}`}>
              <Medal size={30} />
              <span className="font-crest text-2xl font-bold">{t('contest.place', { n: x.place })}</span>
            </div>
          </div>
        ))}
      </div>
      <ol className="mx-auto mt-6 max-w-md space-y-1 text-left text-lg">
        {ranking.map((x) => <li key={x.player} className="flex justify-between border-b border-parchment-200 py-1"><span><b>{t('contest.place', { n: x.place })}</b> — {nameOf(x.player)}</span><span><span className="mr-3 text-base text-navy-500" data-rights>{t('contest.correctCount')}: {rights[x.player]} / {total}</span><span className="font-bold">{x.score} / {max}</span></span></li>)}
      </ol>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button className="btn-gold px-6 py-3 text-lg" onClick={onAgain} data-contest-again><RotateCcw size={20} />{t('contest.again')}</button>
        <button className="btn-outline px-6 py-3 text-lg" onClick={onSetup} data-contest-newplayers><Users size={20} />{t('contest.newPlayers')}</button>
      </div>
    </div>
  );
}

/* ───────────────────────── solo game ───────────────────────── */

function SoloBar({ name, score, right, asked }: { name: string; score: number; right: number; asked: number }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-2xl border-2 border-sky-500 bg-sky-50 px-4 py-3" data-scoreboard data-solo>
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-sky-600 text-white"><UserRound size={24} /></span>
      <span className="min-w-0 flex-1 truncate text-xl font-bold text-sky-800" data-player-name>{name}</span>
      <span className="text-lg font-semibold text-navy" data-solo-rights>{t('contest.correctCount')}: <b>{right}</b> / {asked}</span>
      <span className="font-display text-5xl font-bold leading-none text-navy" data-player={0} data-player-score>{score}</span>
    </div>
  );
}

function SoloResult({ name, score, right, total, max, onAgain, onSetup }: {
  name: string; score: number; right: number; total: number; max: number; onAgain: () => void; onSetup: () => void;
}) {
  const { t } = useI18n();
  const pct = total > 0 ? Math.round((right / total) * 100) : 0;
  const v = verdictOf(right, total);
  const tone = v === 'great' ? 'text-emerald-700' : v === 'good' ? 'text-amber-700' : 'text-red-700';
  return (
    <div className="animate-fade-in rounded-2xl border border-parchment-300 bg-white p-5 text-center shadow-card sm:p-8" data-solo-result data-verdict={v}>
      <Trophy size={44} className="mx-auto text-amber-500" />
      <h3 className="mt-2 font-display text-3xl font-bold text-navy">{t('contest.soloResults')}</h3>
      <div className="mt-1 text-xl font-semibold text-navy-500">{name}</div>
      <div className="mx-auto mt-6 grid max-w-2xl gap-3 sm:grid-cols-3">
        <div className="animate-pop rounded-2xl bg-navy p-4 text-parchment">
          <div className="text-sm font-bold uppercase tracking-wider text-bronze-light">{t('contest.finalScore')}</div>
          <div className="font-display text-5xl font-bold" data-solo-score>{score}</div>
          <div className="text-base opacity-80">/ {max}</div>
        </div>
        <div className="animate-pop rounded-2xl bg-emerald-50 p-4 text-emerald-900 ring-2 ring-emerald-200">
          <div className="text-sm font-bold uppercase tracking-wider">{t('contest.correctCount')}</div>
          <div className="font-display text-5xl font-bold" data-solo-right>{right}</div>
          <div className="text-base opacity-80">/ {total}</div>
        </div>
        <div className="animate-pop rounded-2xl bg-bronze-pale p-4 text-navy ring-2 ring-bronze/30">
          <div className="text-sm font-bold uppercase tracking-wider text-bronze-dark">{t('contest.accuracy')}</div>
          <div className="font-display text-5xl font-bold" data-solo-pct>{pct}%</div>
        </div>
      </div>
      <p className={`mt-5 text-2xl font-bold ${tone}`} data-solo-verdict>{t(v === 'great' ? 'contest.verdictGreat' : v === 'good' ? 'contest.verdictGood' : 'contest.verdictTry')}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button className="btn-gold px-6 py-3 text-lg" onClick={onAgain} data-contest-again><RotateCcw size={20} />{t('contest.again')}</button>
        <button className="btn-outline px-6 py-3 text-lg" onClick={onSetup} data-contest-newplayers><Users size={20} />{t('contest.newPlayers')}</button>
      </div>
    </div>
  );
}
