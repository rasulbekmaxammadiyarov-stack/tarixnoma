import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { TimerMode } from '@/data/gameMeta';
import { useI18n } from '@/i18n';
import { sfx } from '@/lib/sound';

/*
 * "2 Guruh Bahsi va Taymer": the two-team score and timer shared by every game.
 * Team names and scores are remembered between games (localStorage); the timer starts from
 * each game's default (question timer, round/duel timer or no timer).
 */
export type Team = 0 | 1;
const KEY = 'tarixnoma.arena';
interface Saved { names: [string, string]; scores: [number, number]; turn: Team; autoTurn: boolean; autoStart: boolean }

export interface Arena {
  names: [string, string];
  scores: [number, number];
  turn: Team;
  autoTurn: boolean;
  autoStart: boolean;
  /* timer */
  mode: TimerMode;
  preset: number;
  left: number;
  running: boolean;
  expired: boolean;
  /** increases every time the timer runs out (games react to it) */
  expiredCount: number;
  /* team actions */
  setName: (team: Team, name: string) => void;
  award: (points: number, team?: Team) => void;
  /** a game reports an answer: points go to the team (default: the one on turn), then the turn passes on */
  answered: (correct: boolean, points: number, opts?: { team?: Team; penalty?: number; keepTurn?: boolean }) => void;
  switchTurn: (to?: Team) => void;
  resetScores: () => void;
  setAutoTurn: (v: boolean) => void;
  setAutoStart: (v: boolean) => void;
  /* timer actions */
  setMode: (m: TimerMode) => void;
  setPreset: (sec: number) => void;
  toggle: () => void;
  start: () => void;
  pause: () => void;
  addTime: (sec: number) => void;
  reset: () => void;
  /** a new question starts: question timer restarts (if auto-start is on) */
  newQuestion: () => void;
  /** start a round / duel countdown of `sec` seconds */
  startRound: (sec?: number) => void;
}

const Ctx = createContext<Arena | null>(null);
const noop = () => {};
/** Games call this; outside a GameShell every action is a no-op. */
export function useArena(): Arena {
  return useContext(Ctx) ?? FALLBACK;
}
const FALLBACK: Arena = {
  names: ['1', '2'], scores: [0, 0], turn: 0, autoTurn: true, autoStart: true, mode: 'off', preset: 30, left: 30, running: false, expired: false, expiredCount: 0,
  setName: noop, award: noop, answered: noop, switchTurn: noop, resetScores: noop, setAutoTurn: noop, setAutoStart: noop,
  setMode: noop, setPreset: noop, toggle: noop, start: noop, pause: noop, addTime: noop, reset: noop, newQuestion: noop, startRound: noop,
};

function load(defNames: [string, string]): Saved {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Saved> | null;
    if (v && Array.isArray(v.names) && Array.isArray(v.scores)) {
      return {
        names: [String(v.names[0] || defNames[0]).slice(0, 40), String(v.names[1] || defNames[1]).slice(0, 40)],
        scores: [Number(v.scores[0]) || 0, Number(v.scores[1]) || 0],
        turn: v.turn === 1 ? 1 : 0, autoTurn: v.autoTurn !== false, autoStart: v.autoStart !== false,
      };
    }
  } catch { /* ignore */ }
  return { names: defNames, scores: [0, 0], turn: 0, autoTurn: true, autoStart: true };
}

export function ArenaProvider({ timer, children }: { timer: { mode: TimerMode; sec: number }; children: ReactNode }) {
  const { t } = useI18n();
  const [saved, setSaved] = useState<Saved>(() => load([t('games.truefalse.teamA'), t('games.truefalse.teamB')]));
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* ignore */ } }, [saved]);

  const [mode, setModeState] = useState<TimerMode>(timer.mode);
  const [preset, setPresetState] = useState(timer.sec);
  const [left, setLeft] = useState(timer.sec);
  const [running, setRunning] = useState(false);
  const [expiredCount, setExpiredCount] = useState(0);
  const endsAt = useRef(0);
  const lastBeep = useRef(-1);
  /** questions only auto-start the timer after the teacher has started it once */
  const armed = useRef(false);

  // countdown: wall-clock based so it stays accurate when the tab is busy
  useEffect(() => {
    if (!running || mode === 'off') return;
    const id = setInterval(() => {
      const ms = endsAt.current - Date.now();
      const sec = Math.max(0, Math.ceil(ms / 1000));
      setLeft(sec);
      if (sec > 0 && sec <= 3 && lastBeep.current !== sec) { lastBeep.current = sec; sfx.beep(); }
      if (ms <= 0) {
        setRunning(false); lastBeep.current = -1;
        setExpiredCount((c) => c + 1);
        sfx.timeUp();
      }
    }, 200);
    return () => clearInterval(id);
  }, [running, mode]);

  const start = useCallback(() => {
    if (mode === 'off') return;
    armed.current = true;
    setLeft((l) => { const v = l > 0 ? l : preset; endsAt.current = Date.now() + v * 1000; return v; });
    setRunning(true);
  }, [mode, preset]);
  const pause = useCallback(() => setRunning(false), []);
  const toggle = useCallback(() => (running ? pause() : start()), [running, pause, start]);
  const reset = useCallback(() => { setRunning(false); setLeft(preset); lastBeep.current = -1; }, [preset]);
  const addTime = useCallback((sec: number) => {
    setLeft((l) => {
      const v = Math.max(0, Math.min(3600, l + sec));
      endsAt.current = Date.now() + v * 1000;
      return v;
    });
  }, []);
  const setMode = useCallback((m: TimerMode) => {
    setModeState(m); setRunning(false);
    const sec = m === 'round' ? (preset >= 60 ? preset : 60) : m === 'question' ? (preset <= 60 ? preset : 30) : preset;
    setPresetState(sec); setLeft(sec);
  }, [preset]);
  const setPreset = useCallback((sec: number) => { setPresetState(sec); setLeft(sec); setRunning(false); }, []);
  const newQuestion = useCallback(() => {
    if (mode !== 'question') return;
    lastBeep.current = -1;
    setLeft(preset);
    if (saved.autoStart && armed.current) { endsAt.current = Date.now() + preset * 1000; setRunning(true); } else setRunning(false);
  }, [mode, preset, saved.autoStart]);
  const startRound = useCallback((sec?: number) => {
    const v = sec ?? preset;
    setModeState((m) => (m === 'off' ? 'off' : 'round'));
    if (mode === 'off') return;
    setPresetState(v); setLeft(v); lastBeep.current = -1; armed.current = true;
    endsAt.current = Date.now() + v * 1000; setRunning(true);
  }, [mode, preset]);

  const award = useCallback((points: number, team?: Team) => {
    if (!points) return;
    setSaved((s) => {
      const k = team ?? s.turn;
      const scores: [number, number] = [...s.scores];
      scores[k] += points;
      return { ...s, scores };
    });
  }, []);
  const switchTurn = useCallback((to?: Team) => setSaved((s) => ({ ...s, turn: to ?? (s.turn === 0 ? 1 : 0) })), []);
  const answered = useCallback<Arena['answered']>((correct, points, opts = {}) => {
    setRunning(false);
    setSaved((s) => {
      const k = opts.team ?? s.turn;
      const scores: [number, number] = [...s.scores];
      if (correct) scores[k] += points; else if (opts.penalty) scores[k] -= opts.penalty;
      const turn: Team = s.autoTurn && !opts.keepTurn ? (s.turn === 0 ? 1 : 0) : s.turn;
      return { ...s, scores, turn };
    });
  }, []);

  const value = useMemo<Arena>(() => ({
    ...saved, mode, preset, left, running, expired: mode !== 'off' && left === 0 && expiredCount > 0, expiredCount,
    setName: (team, name) => setSaved((s) => { const names: [string, string] = [...s.names]; names[team] = name.slice(0, 40); return { ...s, names }; }),
    award, answered, switchTurn,
    resetScores: () => setSaved((s) => ({ ...s, scores: [0, 0], turn: 0 })),
    setAutoTurn: (v) => setSaved((s) => ({ ...s, autoTurn: v })),
    setAutoStart: (v) => setSaved((s) => ({ ...s, autoStart: v })),
    setMode, setPreset, toggle, start, pause, addTime, reset, newQuestion, startRound,
  }), [saved, mode, preset, left, running, expiredCount, award, answered, switchTurn, setMode, setPreset, toggle, start, pause, addTime, reset, newQuestion, startRound]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** mm:ss for the big display. */
export const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
