/*
 * Soft synthesized sound effects (Web Audio API, no files).
 * Muted state is shared and remembered per browser.
 */
import { useSyncExternalStore } from 'react';

const KEY = 'tarixnoma.sound';
let muted = (() => { try { return localStorage.getItem(KEY) === 'off'; } catch { return false; } })();
const listeners = new Set<() => void>();
let ctx: AudioContext | null = null;

function ac(): AudioContext | null {
  if (muted) return null;
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch { return null; }
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.08) {
  const c = ac(); if (!c) return;
  const t0 = c.currentTime + start;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0); o.stop(t0 + dur + 0.02);
}

export const sfx = {
  /** wheel tick — short wooden click */
  tick: () => tone(1800, 0, 0.035, 'triangle', 0.05),
  /** countdown beep */
  beep: () => tone(880, 0, 0.12, 'sine', 0.07),
  correct: () => { tone(660, 0, 0.14); tone(990, 0.1, 0.22); },
  wrong: () => { tone(220, 0, 0.22, 'triangle', 0.07); tone(165, 0.12, 0.28, 'triangle', 0.06); },
  /** gentle "golden" fanfare for the draw result */
  fanfare: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.45, 'triangle', 0.07)),
  /** timer ran out — three falling square tones */
  timeUp: () => { tone(988, 0, 0.16, 'square', 0.045); tone(784, 0.18, 0.16, 'square', 0.045); tone(523, 0.36, 0.55, 'square', 0.055); },
  unlock: () => { tone(392, 0, 0.12, 'square', 0.03); tone(784, 0.12, 0.3, 'triangle', 0.07); tone(1175, 0.26, 0.4, 'sine', 0.06); },
};

export function setMuted(v: boolean) {
  muted = v;
  try { localStorage.setItem(KEY, v ? 'off' : 'on'); } catch { /* ignore */ }
  listeners.forEach((l) => l());
}
export function useMuted(): boolean {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, () => muted);
}
