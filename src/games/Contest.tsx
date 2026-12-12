import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Check, ChevronRight, Gavel, Hand, KeyRound, Lightbulb, Link2, Maximize2, Medal, Minimize2, PackageOpen, Play,
  Crown, Heart, RotateCcw, SkipForward, Sparkles, Swords, ThumbsDown, ThumbsUp, Timer, Trophy, UserRound, Users, X,
} from 'lucide-react';
import type { L, Resource } from '@/data/types';
import { pointsFor, scoreRule, STREAK_BONUS, STREAK_FROM, HINT_POINTS, type GameMeta, type ScoreRule } from '@/data/gameMeta';
import { useI18n } from '@/i18n';
import { GameIcon } from './icons';
import { buildDeck, isSimple, levelAt, placesOf, textOf, verdictOf, type Item } from './deck';
import { ColumnsBoard, FlashBoard, MatchBoard, MemoryBoard, OrderBoard, ShortBoard } from './boards';

export { buildDeck, easier, placesOf, verdictOf } from './deck';

/* ───────────────────────── settings ───────────────────────── */

type Mode = 'turn' | 'buzz';
type Who = 'pupil' | 'team';
type Count = 1 | 2 | 3;
/** how the game is played: one pupil, a 1×1 duel with lives, or 2–3 teams */
export type Style = 'solo' | 'duel' | 'team';
interface Setup { style: Style; count: Count; names: string[]; mode: Mode; who: Who }
/** lives each duellist starts with; a wrong answer costs one (points are never taken away) */
export const DUEL_LIVES = 3;
/** count and "who" always follow the style */
export const styled = <S extends { style: Style; count: Count; who: Who }>(s: S): S =>
  s.style === 'solo' ? { ...s, count: 1, who: 'pupil' } : s.style === 'duel' ? { ...s, count: 2, who: 'pupil' } : { ...s, count: s.count === 3 ? 3 : 2, who: 'team' };
/** duel winner: whoever still has lives, else more points; -1 = draw */
export function duelWinner(scores: number[], lives: number[]): { winner: number; by: 'lives' | 'score' | 'tie' } {
  const [a, b] = [lives[0] > 0, lives[1] > 0];
  if (a !== b) return { winner: a ? 0 : 1, by: 'lives' };
  if (scores[0] !== scores[1]) return { winner: scores[0] > scores[1] ? 0 : 1, by: 'score' };
  return { winner: -1, by: 'tie' };
}
const KEY = 'tarixnoma.contest';
const loadSetup = (): Setup => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Setup | null;
    if (s && [1, 2, 3].includes(s.count) && Array.isArray(s.names)) {
      const style: Style = s.style === 'solo' || s.style === 'duel' || s.style === 'team' ? s.style : s.count === 1 ? 'solo' : s.who === 'team' ? 'team' : 'duel';
      return styled({ style, count: s.count, names: [0, 1, 2].map((i) => String(s.names[i] ?? '').slice(0, 24)), mode: s.mode === 'buzz' ? 'buzz' : 'turn', who: s.who === 'team' ? 'team' : 'pupil' });
    }
  } catch { /* storage blocked */ }
  return { style: 'duel', count: 2, names: ['', '', ''], mode: 'turn', who: 'pupil' };
};
const saveSetup = (s: Setup) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } };

/** player colours: card, chip and pawn */
const TONE = [
  { ring: 'ring-sky-400', bg: 'bg-sky-600', soft: 'bg-sky-50', text: 'text-sky-800', border: 'border-sky-500', color: 'contest.colorBlue' },
  { ring: 'ring-rose-400', bg: 'bg-rose-600', soft: 'bg-rose-50', text: 'text-rose-800', border: 'border-rose-500', color: 'contest.colorRed' },
  { ring: 'ring-emerald-400', bg: 'bg-emerald-600', soft: 'bg-emerald-50', text: 'text-emerald-800', border: 'border-emerald-500', color: 'contest.colorGreen' },
];
const STYLE_KEY: Record<Style, string> = { solo: 'contest.styleSolo', duel: 'contest.styleDuel', team: 'contest.styleTeam' };
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

type Status = 'ask' | 'right' | 'partial' | 'wrong' | 'retry' | 'reveal';

/** the scoring rule in words, for the setup box and the header badge */
function ruleText(t: (k: string, v?: Record<string, string | number>) => string, rule: ScoreRule): string {
  if (!rule.typed) return t('contest.pointsRule', { p: rule.base });
  const main = rule.hintCut
    ? t('contest.pointsClues', { a: HINT_POINTS[0], b: HINT_POINTS[1], c: HINT_POINTS[2] })
    : rule.streak ? t('contest.pointsQuick', { p: rule.base, k: STREAK_FROM, b: STREAK_BONUS })
      : rule.versus ? t('contest.pointsVersus', { p: rule.base }) : t('contest.pointsDeep', { p: rule.base });
  return `${main} ${t('contest.pointsNoMinus')}`;
}

/* ───────────────────────── the contest frame ───────────────────────── */

export default function Contest({ r, meta }: { r: Resource; meta: GameMeta }) {
  const { t, tr, lang, setLang } = useI18n();
  const [setup, setSetupRaw] = useState<Setup>(() => { const s = loadSetup(); return meta.team ? styled({ ...s, style: s.style === 'solo' ? 'team' : s.style, mode: 'buzz' }) : s; });
  const [phase, setPhase] = useState<'setup' | 'play' | 'pause' | 'end'>('setup');
  const [deck, setDeck] = useState<Item[]>([]);
  const [qi, setQi] = useState(0);
  const [played, setPlayed] = useState(0);
  const [scores, setScores] = useState<number[]>([0, 0, 0]);
  const [rights, setRights] = useState<number[]>([0, 0, 0]);
  const [lives, setLives] = useState<number[]>([DUEL_LIVES, DUEL_LIVES]);
  const [lostLife, setLostLife] = useState<number | null>(null);
  const [turn, setTurn] = useState(0);
  /** buzz mode: who answers the current question (turn mode: always `turn`) */
  const [answering, setAnswering] = useState<number | null>(null);
  const [locked, setLocked] = useState<number[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const [status, setStatus] = useState<Status>('ask');
  const [gain, setGain] = useState(0);
  const [hints, setHints] = useState(1);
  const [streaks, setStreaks] = useState<number[]>([0, 0, 0]);
  const [bonus, setBonus] = useState(false);
  const [stake, setStake] = useState<1 | 2 | null>(null);
  const [aloudShown, setAloudShown] = useState(false);
  const [opened, setOpened] = useState<number[]>([]);
  const [chestOpen, setChestOpen] = useState(false);
  const [left, setLeft] = useState(meta.timer ?? 0);
  const [full, setFull] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const n = setup.count;
  const solo = n === 1;
  const duel = setup.style === 'duel';
  const simpleGame = meta.board === 'choice' || meta.board === 'tf' || meta.board === 'short';
  /** "who answers first" only fits one-click answers; solo, blitz and the other boards go in turn */
  const mode: Mode = solo || !simpleGame || meta.timer ? 'turn' : setup.mode;
  const setSetup = (s: Setup) => setSetupRaw(styled(s));
  /** facts are shown in the material's own language; only the interface follows the site language */
  const cx = useCallback((v: L | undefined) => (r.lang ? textOf(v, r.lang) : v ? tr(v) : ''), [r.lang, tr]);
  const nameOf = useCallback((i: number) => setup.names[i]?.trim()
    || (setup.style === 'team' ? t('contest.teamColor', { color: t(TONE[i].color) }) : t('contest.pupil', { n: i + 1 })), [setup, t]);
  const item = deck[qi];
  const rule = useMemo(() => scoreRule(r.lang, meta, setup.style), [r.lang, meta, setup.style]);
  const easyTurn = levelAt(qi) === 'easy';
  const baseHints = easyTurn ? 2 : 1;
  const shownHints = Math.max(baseHints, hints);
  /** points a correct answer earns now (streak: this answer included) */
  const pointsNow = (who: number) => pointsFor(rule, shownHints - baseHints, (streaks[who] ?? 0) + 1);
  const active = mode === 'turn' ? turn : answering;
  const done = status === 'right' || status === 'partial' || status === 'wrong' || status === 'reveal';

  const resetQuestion = () => { setLostLife(null); setAnswering(null); setLocked([]); setPicked(null); setStatus('ask'); setHints(1); setGain(0); setBonus(false); setStake(null); setAloudShown(false); };
  const start = () => {
    saveSetup(setup);
    setDeck(buildDeck(r, 'mixed', true, r.lang)); setQi(0); setPlayed(0); setScores([0, 0, 0]); setRights([0, 0, 0]); setLives([DUEL_LIVES, DUEL_LIVES]); setTurn(0); setStreaks([0, 0, 0]);
    setOpened([]); setChestOpen(false); setLeft(meta.timer ?? 0); resetQuestion(); setPhase('play');
  };

  /** score the active player: fraction of the turn done right (1 = all) */
  /** duel: a wrong answer costs a life (never points) */
  const loseLife = (who: number) => {
    if (!duel) return;
    setLives((l) => l.map((v, i) => (i === who ? Math.max(0, v - 1) : v)));
    setLostLife(who);
  };
  const award = (who: number, fraction: number) => {
    // UZ / RU: the same +10 for every correct answer; QQ: by the kind of task (see scoreRule). Anything less gives 0.
    const right = fraction >= 1;
    const g = right ? pointsNow(who) : 0;
    setBonus(right && rule.streak && (streaks[who] ?? 0) + 1 >= STREAK_FROM);
    setStreaks((s) => s.map((v, i) => (i === who ? (right ? v + 1 : 0) : v)));
    if (fraction < 0.5) loseLife(who);
    setScores((s) => s.map((v, i) => (i === who ? v + g : v)));
    if (fraction >= 1) setRights((s) => s.map((v, i) => (i === who ? v + 1 : v)));
    setGain(g);
    setPlayed((p) => p + 1);
    setStatus(fraction >= 1 ? 'right' : fraction > 0 ? 'partial' : 'wrong');
  };

  const choose = (opt: number) => {
    if (!item || active === null || active === undefined) return;
    // short answer: the teacher accepts a different spelling after a wrong check
    if (opt === -2) {
      if (status !== 'wrong') return;
      // the wrong check already broke the streak; the accepted answer starts it again
      const g = pointsFor(rule, 0, 1);
      setStreaks((s) => s.map((v, i) => (i === active ? 1 : v)));
      setScores((s) => s.map((v, i) => (i === active ? v + g : v)));
      setRights((s) => s.map((v, i) => (i === active ? v + 1 : v)));
      setGain(g); setStatus('right');
      return;
    }
    if (done || status === 'retry') return;
    setPicked(opt);
    const answer = isSimple(item) ? item.answer : 0;
    if (opt === answer) award(active, 1);
    else if (mode === 'buzz') {
      loseLife(active);
      setStreaks((s) => s.map((v, i) => (i === active ? 0 : v)));
      const nextLocked = [...locked, active];
      setLocked(nextLocked);
      setAnswering(null);
      if (nextLocked.length >= n) { setStatus('reveal'); setPlayed((p) => p + 1); } else setStatus('retry');
    } else award(active, 0);
  };
  const finishBoard = (fraction: number) => { if (!done && active !== null && active !== undefined) award(active, fraction); };
  const buzz = (p: number) => {
    if (mode !== 'buzz' || done || locked.includes(p)) return;
    setAnswering(p); setPicked(null); setStatus('ask');
  };
  const skip = () => { if (!done) { setPicked(null); setStatus('reveal'); setPlayed((p) => p + 1); } };
  const outOfLives = duel && lives.some((v) => v <= 0);
  const next = useCallback(() => {
    if (outOfLives) { setPhase('end'); return; }
    if (meta.chest) {
      const o = [...opened, qi];
      setOpened(o); setChestOpen(false); resetQuestion(); setTurn((v) => (v + 1) % n);
      if (o.length >= deck.length) setPhase('end');
      return;
    }
    if (qi + 1 >= deck.length) { setPhase('end'); return; }
    setQi((i) => i + 1);
    if (!meta.timer) setTurn((v) => (v + 1) % n);
    resetQuestion();
  }, [outOfLives, meta.chest, meta.timer, opened, qi, deck.length, n]); // eslint-disable-line react-hooks/exhaustive-deps
  const openChest = (i: number) => { if (opened.includes(i)) return; setQi(i); resetQuestion(); setChestOpen(true); };

  // blitz: each player has `timer` seconds; answers move on by themselves
  useEffect(() => {
    if (!meta.timer || phase !== 'play') return;
    const id = window.setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
  }, [meta.timer, phase]);
  useEffect(() => {
    if (!meta.timer || phase !== 'play' || left > 0) return;
    if (turn + 1 < n) { setPhase('pause'); } else setPhase('end');
  }, [left, meta.timer, phase, turn, n]);
  useEffect(() => {
    if (!meta.timer || phase !== 'play' || !done) return;
    if (outOfLives) { const id = window.setTimeout(() => setPhase('end'), 900); return () => window.clearTimeout(id); }
    const id = window.setTimeout(() => next(), 650);
    return () => window.clearTimeout(id);
  }, [meta.timer, phase, done, next]);
  const nextPlayer = () => { setTurn((v) => v + 1); setLeft(meta.timer ?? 0); if (qi + 1 < deck.length) setQi((i) => i + 1); resetQuestion(); setPhase('play'); };

  // keyboard: 1–3 = who answers (buzz), A–D = option, Enter = next
  const keys = useRef({ choose, buzz, next, done, phase, simple: !!item && (item.t === 'choice' || item.t === 'tf') && (!meta.auction || stake === 1) });
  keys.current = { choose, buzz, next, done, phase, simple: !!item && (item.t === 'choice' || item.t === 'tf') && (!meta.auction || stake === 1) };
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (!el || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || keys.current.phase !== 'play') return;
      const k = e.key.toUpperCase();
      if (/^[1-3]$/.test(k)) keys.current.buzz(Number(k) - 1);
      else if (keys.current.simple && LETTERS.slice(0, 4).includes(k)) keys.current.choose(LETTERS.indexOf(k));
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

  const total = useMemo(() => buildDeck(r, 'mixed', false, r.lang).length, [r]);
  const showBoard = phase === 'play' && item && (!meta.chest || chestOpen);
  const answerText = (it: Item) => (it.t === 'tf' ? t(meta.myth ? (it.answer === 0 ? 'contest.fact' : 'contest.mythWord') : (it.answer === 0 ? 'contest.yes' : 'contest.no'))
    : it.t === 'choice' ? cx(it.options[it.answer]) : it.t === 'short' ? cx(it.accept[0]) : '');

  return (
    <div ref={ref} data-game-shell={meta.kind} data-contest={meta.kind} data-board-kind={meta.board} data-phase={phase} data-projector={full || undefined}
      className={full ? 'fixed inset-0 z-[90] overflow-auto bg-parchment p-4 sm:p-8' : ''}>
      {/* header: game, rules, level, language, restart, full screen */}
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-parchment-300 bg-gradient-to-r from-parchment-50 to-bronze-pale/60 px-4 py-3">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-navy text-bronze-light shadow-card"><GameIcon kind={meta.kind} size={24} /></span>
        <div className="min-w-0 flex-1">
          <div className="font-display text-2xl font-semibold text-navy sm:text-[28px]">{tr(meta.title)}</div>
          <p className="text-[15px] leading-snug text-ink/80" data-rules>{tr(meta.rules)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1.5 text-base font-bold text-white shadow-card" data-points={rule.base} data-points-typed={rule.typed || undefined} title={ruleText(t, rule)}>
            <Check size={18} />{t('contest.pointsBadge', { p: rule.hintCut ? HINT_POINTS[0] : rule.base })}{rule.streak ? ` · ${t('contest.streakBadge', { b: STREAK_BONUS })}` : ''}
          </span>
          <div className="flex overflow-hidden rounded-lg border border-parchment-400 bg-white" role="group" aria-label={t('contest.language')} data-contest-lang>
            {([['uz', 'UZ'], ['kaa', 'QQ'], ['ru', 'RU']] as const).map(([l, label]) => (
              <button key={l} type="button" onClick={() => setLang(l)} aria-pressed={lang === l} data-contest-lang-btn={l}
                className={`px-2.5 py-2 text-sm font-bold transition ${lang === l ? 'bg-navy text-bronze-light' : 'text-navy hover:bg-parchment-100'}`}>{label}</button>
            ))}
          </div>
          {phase !== 'setup' && <button className="btn-gold px-4 py-2 text-base" onClick={start} data-contest-restart><RotateCcw size={18} />{t('contest.restart')}</button>}
          <button className="btn-ghost" onClick={toggleFull} aria-label={t('contest.fullscreen')} title={t('contest.fullscreen')}>{full ? <Minimize2 size={20} /> : <Maximize2 size={20} />}</button>
        </div>
      </div>

      <div className={full ? 'mx-auto max-w-6xl' : ''}>
        {phase === 'setup' && <SetupScreen setup={setup} rule={rule} onChange={setSetup} onStart={start} total={total} allowSolo={!meta.team} allowBuzz={simpleGame && !meta.timer} />}

        {(phase === 'play' || phase === 'pause') && (
          <>
            {solo
              ? <SoloBar name={nameOf(0)} score={scores[0]} right={rights[0]} asked={played} />
              : <Scoreboard n={n} nameOf={nameOf} scores={scores} active={active ?? null} locked={locked} mode={mode} canBuzz={!done && !!showBoard} onBuzz={buzz}
                lives={duel ? lives : undefined} lostLife={lostLife} team={setup.style === 'team'} />}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full bg-navy px-3 py-1 font-display text-lg font-semibold text-parchment" data-contest-progress>
                {meta.chest ? t('contest.opened', { i: opened.length, n: deck.length }) : t('contest.question', { i: qi + 1, n: deck.length })}
              </span>
              <span className="rounded-full border-2 border-navy/20 bg-white px-3 py-1 text-base font-bold text-navy" data-contest-style={setup.style}>
                {t(STYLE_KEY[setup.style])}{duel && !meta.timer ? ` · ${t('contest.round', { i: Math.floor((meta.chest ? opened.length : qi) / 2) + 1 })}` : ''}
              </span>
              {meta.timer ? (
                <span className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 font-display text-2xl font-bold ${left <= 10 ? 'animate-pulse bg-red-700 text-white' : 'bg-bronze-pale text-navy'}`} data-timer={left}>
                  <Timer size={22} />{left}
                </span>
              ) : null}
              {!solo && <span className="text-lg font-semibold text-navy" data-contest-turn>
                {mode === 'turn' || answering !== null
                  ? <span className="inline-flex items-center gap-2"><Hand size={20} className="text-bronze" />{t('contest.turnOf', { name: nameOf(active ?? 0) })}</span>
                  : <span className="inline-flex items-center gap-2 text-bronze-dark"><Users size={20} />{t('contest.whoFirst')}</span>}
              </span>}
            </div>

            {phase === 'pause' && (
              <div className="mt-4 animate-pop rounded-2xl border-2 border-bronze bg-bronze-pale p-6 text-center" data-contest-pause>
                <Timer size={40} className="mx-auto text-bronze-dark" />
                <p className="mt-2 font-display text-2xl font-bold text-navy">{t('contest.timeUp', { name: nameOf(turn) })}</p>
                <button className="btn-gold mt-4 px-8 py-3 text-xl" onClick={nextPlayer} data-contest-nextplayer><Play size={22} />{t('contest.turnOf', { name: nameOf(turn + 1) })}</button>
              </div>
            )}

            {phase === 'play' && meta.chest && !chestOpen && (
              <ChestGrid count={deck.length} opened={opened} onOpen={openChest} />
            )}

            {showBoard && (
              <div key={`${qi}-${opened.length}`} className="mt-3 animate-slide-up">
                {isSimple(item) ? (
                  <SimpleBoard meta={meta} item={item} cx={cx} lot={qi + 1} picked={picked} status={status} done={done}
                    hints={shownHints} onHint={() => setHints((h) => Math.max(baseHints, h) + 1)}
                    canAnswer={!done && status !== 'retry' && active !== null && (!meta.auction || stake !== null)} onChoose={choose}
                    stake={stake} onStake={setStake} aloudShown={aloudShown} onAloud={() => setAloudShown(true)} />
                ) : item.t === 'match' ? <MatchBoard item={item} cx={cx} onDone={finishBoard} done={done} />
                  : item.t === 'columns' ? <ColumnsBoard item={item} cx={cx} onDone={finishBoard} done={done} />
                    : item.t === 'memory' ? <MemoryBoard item={item} cx={cx} onDone={finishBoard} done={done} />
                      : item.t === 'flash' ? <FlashBoard item={item} cx={cx} onDone={finishBoard} done={done} />
                        : <OrderBoard item={item} cx={cx} onDone={finishBoard} done={done} />}
              </div>
            )}

            {/* feedback & navigation */}
            {showBoard && status === 'retry' && (
              <div className="mt-4 animate-fade-in rounded-2xl border-2 border-red-500 bg-red-50 p-4 text-xl font-semibold text-red-800" data-contest-feedback="retry">
                <X size={22} className="mr-2 inline" />{t('contest.retry', { name: nameOf(locked[locked.length - 1]) })}
              </div>
            )}
            {showBoard && done && !meta.timer && (
              <div className={`mt-4 animate-pop rounded-2xl border-2 p-4 ${status === 'right' ? 'border-emerald-600 bg-emerald-50' : status === 'partial' ? 'border-amber-500 bg-amber-50' : 'border-red-500 bg-red-50'}`} data-contest-feedback={status}>
                <div className={`flex flex-wrap items-center gap-2 text-2xl font-bold ${status === 'right' ? 'text-emerald-800' : status === 'partial' ? 'text-amber-800' : 'text-red-800'}`}>
                  {status === 'right' ? <Check size={28} /> : status === 'partial' ? <Sparkles size={26} /> : <X size={28} />}
                  {status === 'partial' ? t('contest.partialNoPoints')
                    : status === 'right'
                    ? (solo ? t('contest.rightSolo', { p: gain }) : t('contest.right', { name: nameOf(active ?? 0), p: gain }))
                    : isSimple(item) ? t('contest.answerWas', { a: answerText(item) }) : t('contest.noPoints')}
                  {status === 'right' && bonus && <span className="rounded-full bg-amber-500 px-3 py-1 text-lg text-white" data-streak-bonus>{t('contest.streakGot', { b: STREAK_BONUS })}</span>}
                </div>
                {isSimple(item) && item.explain && cx(item.explain) && <p className="mt-2 text-lg leading-relaxed text-ink sm:text-xl" data-contest-explain>{cx(item.explain)}</p>}
                {duel && lostLife !== null && <LifeLost name={nameOf(lostLife)} out={lives[lostLife] <= 0} />}
              </div>
            )}
            {showBoard && status === 'retry' && duel && lostLife !== null && <LifeLost name={nameOf(lostLife)} out={lives[lostLife] <= 0} />}
            {showBoard && done && meta.timer ? (
              <div className={`mt-3 text-center text-2xl font-bold ${status === 'right' ? 'text-emerald-700' : 'text-red-700'}`} data-contest-feedback={status}>
                {status === 'right' ? `+${gain}` : answerText(item)}
                {duel && lostLife !== null && <LifeLost name={nameOf(lostLife)} out={lives[lostLife] <= 0} />}
              </div>
            ) : null}
            {showBoard && !meta.timer && (
              <div className="mt-4 flex flex-wrap justify-end gap-2">
                {!done && isSimple(item) && <button className="btn-ghost text-base" onClick={skip} data-contest-skip><SkipForward size={18} />{t('contest.skip')}</button>}
                {done && <button className="btn-gold px-6 py-3 text-xl" onClick={next} data-contest-next>
                  {outOfLives ? <><Trophy size={22} />{t('contest.finish')}</> : meta.chest ? (opened.length + 1 >= deck.length ? <><Trophy size={22} />{t('contest.finish')}</> : <>{t('contest.toChests')}<ChevronRight size={22} /></>)
                    : qi + 1 >= deck.length ? <><Trophy size={22} />{t('contest.finish')}</> : <>{t('contest.next')}<ChevronRight size={22} /></>}
                </button>}
              </div>
            )}
          </>
        )}

        {phase === 'end' && (solo
          ? <SoloResult name={nameOf(0)} score={scores[0]} right={rights[0]} total={Math.max(played, 1)} onAgain={start} onSetup={() => setPhase('setup')} />
          : <Podium n={n} nameOf={nameOf} scores={scores} rights={rights} total={played} onAgain={start} onSetup={() => setPhase('setup')} />)}
        {phase === 'end' && duel && <DuelResult nameOf={nameOf} scores={scores} lives={lives} rights={rights} onAgain={start} onSetup={() => setPhase('setup')} />}
      </div>
    </div>
  );
}

/* ───────────────────────── mystery chests: pick a question ───────────────────────── */

function ChestGrid({ count, opened, onOpen }: { count: number; opened: number[]; onOpen: (i: number) => void }) {
  const { t } = useI18n();
  return (
    <div className="mt-4" data-chests>
      <p className="mb-3 text-lg font-semibold text-navy">{t('contest.pickChest')}</p>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {Array.from({ length: count }, (_, i) => {
          const was = opened.includes(i);
          return (
            <button key={i} type="button" disabled={was} onClick={() => onOpen(i)} data-chest={i}
              className={`relative grid h-24 place-items-center rounded-2xl border-2 font-crest text-3xl font-bold transition ${was ? 'border-parchment-300 bg-parchment-200 text-navy-300' : 'border-bronze bg-gradient-to-b from-amber-200 to-amber-500 text-navy shadow-card hover:-translate-y-1 hover:shadow-lift'}`}>
              {was ? <PackageOpen size={32} /> : i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ───────────────────────── one-click boards: options, true/false, typed answer ───────────────────────── */

function SimpleBoard({ meta, item, cx, lot, picked, status, done, hints, onHint, canAnswer, onChoose, stake, onStake, aloudShown, onAloud }: {
  meta: GameMeta; item: Extract<Item, { t: 'choice' | 'tf' | 'short' }>; cx: (v: L | undefined) => string; lot: number; picked: number | null; status: Status; done: boolean;
  hints: number; onHint: () => void; canAnswer: boolean; onChoose: (i: number) => void; stake: 1 | 2 | null; onStake: (s: 1 | 2) => void; aloudShown: boolean; onAloud: () => void;
}) {
  const { t } = useI18n();
  const reveal = done;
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
  const head = (icon: ReactNode, label: string, text: string, cls = '') => (
    <div className={`relative rounded-2xl border-2 border-navy/10 bg-white p-5 shadow-card sm:p-7 ${cls}`}>
      <div className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-bronze-dark">{icon}{label}</div>
      {text && <div className="font-display text-2xl font-semibold leading-snug text-navy sm:text-[32px]" data-contest-q>{text}</div>}
      {meta.auction && status === 'right' && <span className="absolute right-4 top-4 rotate-[-8deg] animate-pop rounded-lg border-4 border-emerald-600 px-3 py-1 font-crest text-xl font-bold text-emerald-700" data-sold>{t('contest.sold')}</span>}
    </div>
  );

  if (item.t === 'tf') {
    return (
      <div>
        {head(<Lightbulb size={16} />, t(meta.myth ? 'contest.factOrMyth' : 'contest.statement'), cx(item.q))}
        <div className="mt-4 grid grid-cols-2 gap-4">
          {[0, 1].map((i) => {
            const ok = reveal && item.answer === i; const bad = picked === i && i !== item.answer;
            const base = i === 0 ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-red-700 hover:bg-red-800';
            return (
              <button key={i} type="button" onClick={() => onChoose(i)} disabled={!canAnswer} data-option={i} data-tf={i === 0 ? 'true' : 'false'} data-correct={ok ? 'true' : undefined}
                className={`flex min-h-[96px] items-center justify-center gap-3 rounded-2xl text-3xl font-bold text-white shadow-card transition disabled:cursor-default ${reveal && !ok ? 'bg-navy-300' : base} ${ok ? 'ring-8 ring-emerald-200' : ''} ${bad ? 'animate-shake ring-8 ring-red-200' : ''}`}>
                {i === 0 ? <ThumbsUp size={34} /> : <ThumbsDown size={34} />}{t(meta.myth ? (i === 0 ? 'contest.fact' : 'contest.mythWord') : (i === 0 ? 'contest.yes' : 'contest.no'))}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (item.t === 'short') {
    return (
      <div>
        {head(<Swords size={16} />, t('contest.duelQ'), cx(item.q))}
        <div className="mt-4"><ShortBoard item={item} cx={cx} canAnswer={canAnswer} onChoose={onChoose} done={done} picked={picked} /></div>
        {reveal && <p className="mt-3 text-xl font-semibold text-emerald-800" data-short-answer>{t('contest.answerWas', { a: item.accept.map(cx).join(' / ') })}</p>}
      </div>
    );
  }

  // choice boards
  const qText = cx(item.q);
  const label = item.qKey ? t(item.qKey) : meta.ask && !qText ? t(meta.ask) : meta.auction ? t('contest.lot', { n: lot }) : t('contest.duelQ');
  const hs = item.hints ?? [];
  const shown = reveal ? hs.length : Math.min(hints, hs.length);
  const two = item.options.length === 2 && meta.pairOf;
  // auction: first the stake; with ×2 the options stay hidden and the answer is said aloud
  const stakeStep = meta.auction && stake === null && !reveal;
  const aloud = meta.auction && stake === 2;
  return (
    <div>
      {item.prev && <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-bronze-pale px-4 py-1.5 text-lg font-semibold text-bronze-dark" data-chain-prev><Link2 size={18} />{t('contest.prevAnswer', { a: cx(item.prev) })}</div>}
      {two ? <div className="mb-3 text-center font-display text-2xl font-semibold text-navy sm:text-3xl" data-contest-q>{label}</div>
        : head(meta.hints ? <PackageOpen size={18} /> : meta.auction ? <Gavel size={16} /> : <Swords size={16} />, label,
          meta.cloze ? qText.replace(/_{2,}/g, '＿＿＿') : qText, meta.auction ? 'border-bronze/40 bg-gradient-to-br from-bronze-pale to-white' : '')}
      {hs.length > 0 && (
        <ol className="mt-3 space-y-2">
          {hs.map((h, i) => (
            <li key={i} data-hint={i} data-open={i < shown || undefined}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 text-xl font-semibold transition sm:text-2xl ${i < shown ? 'animate-fade-in bg-bronze-pale text-navy' : 'bg-parchment-200 text-navy-300'}`}>
              <KeyRound size={20} className="shrink-0 text-bronze" /><span>{i < shown ? cx(h) : t('contest.hintLocked', { n: i + 1 })}</span>
            </li>
          ))}
          {!reveal && shown < hs.length && <li><button type="button" className="btn-outline" onClick={onHint} data-contest-hint><Lightbulb size={18} />{t('contest.nextHint')}</button></li>}
        </ol>
      )}
      {stakeStep && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2" data-stake>
          <button type="button" className="rounded-2xl border-2 border-navy bg-white px-4 py-4 text-xl font-bold text-navy hover:shadow-card" onClick={() => onStake(1)} data-stake-btn="1">{t('contest.stakeSafe')}</button>
          <button type="button" className="rounded-2xl border-2 border-red-700 bg-red-50 px-4 py-4 text-xl font-bold text-red-800 hover:shadow-card" onClick={() => onStake(2)} data-stake-btn="2">{t('contest.stakeRisk')}</button>
        </div>
      )}
      {aloud && !reveal && (
        <div className="mt-4 rounded-2xl border-2 border-dashed border-red-700 bg-red-50 p-4 text-center" data-aloud>
          <p className="text-xl font-semibold text-red-900">{t('contest.sayAloud')}</p>
          {!aloudShown ? <button type="button" className="btn-gold mt-3 px-6 py-3 text-lg" onClick={onAloud} data-aloud-show>{t('contest.showAnswer')}</button> : (
            <>
              <p className="mt-3 font-display text-3xl font-bold text-navy" data-aloud-answer>{cx(item.options[item.answer])}</p>
              <div className="mt-3 flex justify-center gap-3">
                <button type="button" className="flex items-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3 text-xl font-bold text-white" onClick={() => onChoose(item.answer)} data-aloud-right><Check size={22} />{t('contest.yes')}</button>
                <button type="button" className="flex items-center gap-2 rounded-2xl bg-red-700 px-6 py-3 text-xl font-bold text-white" onClick={() => onChoose(-1)} data-aloud-wrong><X size={22} />{t('contest.no')}</button>
              </div>
            </>
          )}
        </div>
      )}
      {!stakeStep && !(aloud && !reveal) && (two ? (
        <div className="grid items-stretch gap-3 sm:grid-cols-[1fr_auto_1fr]">
          {opt(0, <span className="w-full text-center">{cx(item.options[0])}</span>, 'min-h-[140px] justify-center')}
          <span className="grid place-items-center font-crest text-3xl font-bold text-bronze">VS</span>
          {opt(1, <span className="w-full text-center">{cx(item.options[1])}</span>, 'min-h-[140px] justify-center')}
        </div>
      ) : (
        <div className={`mt-4 grid gap-3 ${item.ordered && item.options.every((o) => cx(o).length < 14) ? 'grid-cols-2 sm:grid-cols-4' : 'sm:grid-cols-2'}`}>
          {item.options.map((o, i) => opt(i, <>{letter(i)}<span>{cx(o)}</span></>))}
        </div>
      ))}
    </div>
  );
}

/* ───────────────────────── setup ───────────────────────── */

function SetupScreen({ setup, rule, onChange, onStart, total, allowSolo, allowBuzz }: { setup: Setup; rule: ScoreRule; onChange: (s: Setup) => void; onStart: () => void; total: number; allowSolo: boolean; allowBuzz: boolean }) {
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

      <div className="mt-5">
        <span className="label">{t('contest.style')}</span>
        <div className={`grid gap-2 ${allowSolo ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`} data-setup-styles>
          {(['solo', 'duel', 'team'] as const).filter((st) => allowSolo || st !== 'solo').map((st) => (
            <button key={st} type="button" onClick={() => set({ style: st })} aria-pressed={setup.style === st} data-setup={`style-${st}`}
              className={`flex flex-col items-center gap-1 rounded-2xl border-2 px-4 py-4 text-xl font-bold transition ${setup.style === st ? 'scale-[1.02] border-navy bg-navy text-parchment shadow-lift' : 'border-parchment-300 bg-white text-navy hover:-translate-y-0.5 hover:border-bronze'}`}>
              {st === 'solo' ? <UserRound size={30} /> : st === 'duel' ? <Swords size={30} /> : <Users size={30} />}
              {t(STYLE_KEY[st])}
            </button>
          ))}
        </div>
        <p className="mt-2 rounded-xl bg-parchment-100 px-4 py-2.5 text-base text-navy" data-style-hint>
          {t(setup.style === 'solo' ? 'contest.styleSoloHint' : setup.style === 'duel' ? 'contest.styleDuelHint' : 'contest.styleTeamHint', { n: DUEL_LIVES })}
        </p>
        {setup.style === 'team' && <div className="mt-3">
          <span className="label">{t('contest.teamsCount')}</span>
          <div className="grid grid-cols-2 gap-2">
            {([2, 3] as const).map((c) => <Seg key={c} on={setup.count === c} onClick={() => set({ count: c })} data={`count-${c}`}><Users size={20} />{c}</Seg>)}
          </div>
        </div>}
      </div>

      <div className="mt-4 flex items-center gap-3 rounded-2xl border-2 border-emerald-500 bg-emerald-50 px-4 py-3" data-points-rule>
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-emerald-600 font-display text-2xl font-bold text-white">+{rule.hintCut ? HINT_POINTS[0] : rule.base}</span>
        <p className="text-lg font-semibold leading-snug text-emerald-900">{ruleText(t, rule)}</p>
      </div>

      <div className="mt-4">
        <span className="label">{solo ? t('contest.soloName') : setup.style === 'team' ? t('contest.teamNames') : t('contest.duelNames')}</span>
        <div className={`grid gap-2 ${setup.count === 3 ? 'sm:grid-cols-3' : setup.count === 2 ? 'sm:grid-cols-2' : ''}`}>
          {Array.from({ length: setup.count }, (_, i) => (
            <label key={i} className={`flex items-center gap-2 rounded-xl border-2 ${TONE[i].border} bg-white px-3 py-2`}>
              <span className={`grid h-8 shrink-0 place-items-center rounded-full ${TONE[i].bg} px-2.5 font-bold text-white ${setup.style === 'team' ? '' : 'w-8'}`} data-team-color={setup.style === 'team' ? i : undefined}>{setup.style === 'team' ? t(TONE[i].color) : i + 1}</span>
              <input className="min-w-0 flex-1 bg-transparent text-lg font-semibold text-navy outline-none placeholder:text-navy-300" maxLength={24} data-setup-name={i}
                value={setup.names[i]} onChange={(e) => set({ names: setup.names.map((x, j) => (j === i ? e.target.value : x)) })}
                placeholder={setup.style === 'team' ? t('contest.teamColor', { color: t(TONE[i].color) }) : t('contest.pupil', { n: i + 1 })} aria-label={t('contest.nameOf', { n: i + 1 })} />
            </label>
          ))}
        </div>
      </div>

      {!solo && allowBuzz && <div className="mt-4">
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

function Scoreboard({ n, nameOf, scores, active, locked, mode, canBuzz, onBuzz, lives, lostLife, team }: {
  n: number; nameOf: (i: number) => string; scores: number[]; active: number | null; locked: number[]; mode: Mode; canBuzz: boolean; onBuzz: (i: number) => void;
  lives?: number[]; lostLife?: number | null; team?: boolean;
}) {
  const { t } = useI18n();
  const lead = Math.max(...scores.slice(0, n));
  const leaders = scores.slice(0, n).filter((v) => v === lead).length;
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
              {team && lead > 0 && leaders === 1 && scores[i] === lead && <Crown size={22} className="shrink-0 animate-pop text-amber-500" aria-hidden />}
              {on && <span className={`rounded-full ${TONE[i].bg} px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white`}>{t('contest.now')}</span>}
            </div>
            {lives && <div className="mt-1 flex items-center gap-1" data-lives={lives[i]} aria-label={`${t('contest.lives')}: ${lives[i]}`}>
              {Array.from({ length: DUEL_LIVES }, (_, k) => (
                <Heart key={k} size={24} className={`transition ${k < lives[i] ? 'fill-red-600 text-red-600' : 'text-navy-200'} ${lostLife === i && k === lives[i] ? 'animate-pulse' : ''}`} />
              ))}
            </div>}
            <div className="mt-1 flex items-end justify-between">
              <span key={scores[i]} className="inline-block animate-pop font-display text-4xl font-bold leading-none text-navy sm:text-5xl" data-player-score>{scores[i]}</span>
              {buzzable && <span className="text-sm font-semibold text-navy-500">{t('contest.buzz')} · {i + 1}</span>}
            </div>
          </button>
        );
      })}
    </div>
  );
}


/* ───────────────────────── duel: lives & the winner window ───────────────────────── */

function LifeLost({ name, out }: { name: string; out: boolean }) {
  const { t } = useI18n();
  return (
    <div className="mt-2 inline-flex animate-pop items-center gap-2 rounded-full bg-red-700 px-4 py-1.5 text-lg font-bold text-white" data-life-lost>
      <Heart size={20} className="fill-white" />{t(out ? 'contest.outOfLives' : 'contest.lifeLost', { name })}
    </div>
  );
}

function DuelResult({ nameOf, scores, lives, rights, onAgain, onSetup }: {
  nameOf: (i: number) => string; scores: number[]; lives: number[]; rights: number[]; onAgain: () => void; onSetup: () => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(true);
  const res = duelWinner(scores, lives);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[95] grid place-items-center bg-navy/70 p-4 backdrop-blur-sm animate-fade-in" role="dialog" aria-modal="true" aria-label={t('contest.duelTitle')} data-duel-result data-duel-winner={res.winner}>
      <div className="w-full max-w-xl animate-pop rounded-3xl border-4 border-bronze bg-white p-6 text-center shadow-lift sm:p-8">
        <Swords size={44} className="mx-auto text-bronze-dark" />
        <div className="mt-1 text-base font-bold uppercase tracking-widest text-bronze-dark">{t('contest.duelTitle')}</div>
        {res.winner >= 0 ? (
          <>
            <Trophy size={64} className="mx-auto mt-3 animate-bounce text-amber-500" />
            <h3 className={`mt-2 font-display text-4xl font-bold ${TONE[res.winner].text}`} data-duel-winner-name>{t('contest.duelWins', { name: nameOf(res.winner) })}</h3>
            <p className="mt-1 text-lg text-navy-500">{t(res.by === 'lives' ? 'contest.duelByLives' : 'contest.duelByScore')}</p>
          </>
        ) : <h3 className="mt-4 font-display text-4xl font-bold text-navy" data-duel-tie>{t('contest.duelTie')}</h3>}
        <div className="mt-5 grid grid-cols-2 gap-3">
          {[0, 1].map((i) => (
            <div key={i} className={`rounded-2xl border-2 ${TONE[i].border} ${res.winner === i ? `${TONE[i].soft} ring-4 ${TONE[i].ring}` : 'bg-white'} p-3`} data-duel-player={i}>
              <div className={`truncate text-xl font-bold ${TONE[i].text}`}>{nameOf(i)}</div>
              <div className="font-display text-5xl font-bold text-navy" data-final-score>{scores[i]}</div>
              <div className="mt-1 flex justify-center gap-1">
                {Array.from({ length: DUEL_LIVES }, (_, k) => <Heart key={k} size={22} className={k < lives[i] ? 'fill-red-600 text-red-600' : 'text-navy-200'} />)}
              </div>
              <div className="mt-1 text-base text-navy-500">{t('contest.correctCount')}: {rights[i]}</div>
            </div>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button className="btn-gold px-6 py-3 text-lg" onClick={onAgain} data-duel-again><RotateCcw size={20} />{t('contest.restart')}</button>
          <button className="btn-outline px-6 py-3 text-lg" onClick={onSetup}><Users size={20} />{t('contest.newPlayers')}</button>
          <button className="btn-ghost px-4 py-3 text-lg" onClick={() => setOpen(false)} data-duel-close><X size={20} />{t('contest.close')}</button>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── final ranking ───────────────────────── */

function Podium({ n, nameOf, scores, rights, total, onAgain, onSetup }: {
  n: number; nameOf: (i: number) => string; scores: number[]; rights: number[]; total: number; onAgain: () => void; onSetup: () => void;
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
      <h4 className="mt-6 font-display text-xl font-semibold text-navy">{t('contest.ranking')}</h4>
      <ol className="mx-auto mt-2 max-w-md space-y-1 text-left text-lg" data-ranking>
        {ranking.map((x) => <li key={x.player} className="flex justify-between border-b border-parchment-200 py-1"><span className="flex items-center gap-2"><span className={`inline-block h-4 w-4 rounded-full ${TONE[x.player].bg}`} aria-hidden /><b>{t('contest.place', { n: x.place })}</b> — {nameOf(x.player)}</span><span><span className="mr-3 text-base text-navy-500" data-rights>{t('contest.correctCount')}: {rights[x.player]} / {total}</span><span className="font-bold" data-final-score>{x.score}</span></span></li>)}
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

function SoloResult({ name, score, right, total, onAgain, onSetup }: {
  name: string; score: number; right: number; total: number; onAgain: () => void; onSetup: () => void;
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
