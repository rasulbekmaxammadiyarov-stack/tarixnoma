import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BookOpenCheck, Check, Maximize2, Minimize2, RotateCcw, ThumbsDown, ThumbsUp, X } from 'lucide-react';
import type { HistEvent, Resource, Statement, Term } from '@/data/types';
import type { GameMeta } from '@/data/gameMeta';
import { useI18n } from '@/i18n';
import { shuffle } from '@/lib/export';
import { GameIcon } from './icons';

/** Every correct pair / answer / placed element is worth exactly this; nothing is ever subtracted. */
export const QUICK_POINTS = 10;

/**
 * Simple single-board topic games ("Juftini top", "To‘g‘rimi yoki Xato?", "Ketma-ketlikni
 * joylashtir"): one score counter, a restart button and big, projector-friendly type.
 * Texts follow the site language through tr(); content, order and facts stay the same.
 */
export default function QuickGame({ r, meta }: { r: Resource; meta: GameMeta }) {
  const { t, tr } = useI18n();
  const [score, setScore] = useState(0);
  const [round, setRound] = useState(0);
  const [full, setFull] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const add = useCallback(() => setScore((s) => s + QUICK_POINTS), []);
  const restart = () => { setScore(0); setRound((n) => n + 1); };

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

  const max = QUICK_POINTS * (r.game === 'quickpair' ? (r.terms ?? []).length : r.game === 'quicktf' ? (r.statements ?? []).length : orderDeck(r.events ?? []).length);

  return (
    <div ref={ref} data-game-shell={meta.kind} data-quick={meta.kind} data-projector={full || undefined}
      className={full ? 'fixed inset-0 z-[90] overflow-auto bg-parchment p-4 sm:p-8' : ''}>
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-parchment-300 bg-parchment-50 px-3 py-2">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-navy text-bronze-light"><GameIcon kind={meta.kind} size={22} /></span>
        <div className="min-w-0 flex-1">
          <div className="font-display text-xl font-semibold text-navy sm:text-2xl">{tr(meta.title)}</div>
          <p className="flex items-start gap-1.5 text-[15px] leading-snug text-ink/80" data-rules><BookOpenCheck size={16} className="mt-0.5 shrink-0 text-bronze-dark" />{tr(meta.rules)}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="rounded-xl bg-navy px-4 py-1.5 text-center text-parchment" aria-live="polite">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-bronze-light">{t('games.quick.score')}</div>
            <div className="font-display text-3xl font-bold leading-none" data-quick-score>{score}</div>
          </div>
          <button className="btn-outline" onClick={restart} data-quick-restart><RotateCcw size={18} />{t('games.quick.restart')}</button>
          <button className="btn-ghost" onClick={toggleFull} aria-label="fullscreen">{full ? <Minimize2 size={20} /> : <Maximize2 size={20} />}</button>
        </div>
      </div>
      <div className={full ? 'mx-auto max-w-6xl' : ''}>
        {r.game === 'quickpair' && <PairBoard key={round} terms={r.terms ?? []} onRight={add} />}
        {r.game === 'quicktf' && <TFBoard key={round} items={r.statements ?? []} onRight={add} />}
        {r.game === 'quickorder' && <OrderBoard key={round} events={r.events ?? []} onRight={add} />}
      </div>
      <span hidden data-quick-max>{max}</span>
    </div>
  );
}

function Finished({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="mt-5 rounded-2xl border-2 border-emerald-600 bg-emerald-50 p-4 text-center" data-quick-done>
      <div className="font-display text-2xl font-bold text-emerald-800">{t('games.quick.done')}</div>
      {children}
    </div>
  );
}

/* ─────────────── 1. Juftini top ─────────────── */
function PairBoard({ terms, onRight }: { terms: Term[]; onRight: () => void }) {
  const { t, tr } = useI18n();
  const left = useMemo(() => shuffle(terms.map((_, i) => i)), [terms]);
  const right = useMemo(() => {
    let s = shuffle(terms.map((_, i) => i));
    if (terms.length > 2 && s.every((v, i) => v === left[i])) s = [...s.slice(1), s[0]];
    return s;
  }, [terms, left]);
  const [pick, setPick] = useState<{ side: 'l' | 'r'; i: number } | null>(null);
  const [done, setDone] = useState<Set<number>>(new Set());
  const [bad, setBad] = useState<{ l: number; r: number } | null>(null);
  const [right_, setRight] = useState(0);

  const choose = (side: 'l' | 'r', i: number) => {
    if (done.has(i)) return;
    if (!pick || pick.side === side) { setPick({ side, i }); setBad(null); return; }
    const l = side === 'l' ? i : pick.i;
    const rr = side === 'r' ? i : pick.i;
    setPick(null);
    if (l === rr) {
      setDone((d) => new Set(d).add(l));
      setRight((n) => n + 1);
      onRight();
      setBad(null);
    } else {
      setBad({ l, r: rr });
      window.setTimeout(() => setBad((b) => (b && b.l === l && b.r === rr ? null : b)), 900);
    }
  };

  const cls = (side: 'l' | 'r', i: number) => {
    if (done.has(i)) return 'border-emerald-600 bg-emerald-50 text-emerald-800';
    if (bad && (side === 'l' ? bad.l : bad.r) === i) return 'border-red-600 bg-red-50 text-red-800 animate-[shake_.3s]';
    if (pick && pick.side === side && pick.i === i) return 'border-bronze bg-bronze/15 text-navy ring-2 ring-bronze';
    return 'border-parchment-300 bg-white text-ink hover:border-bronze';
  };
  const cell = (side: 'l' | 'r', i: number, text: string) => (
    <button key={`${side}${i}`} disabled={done.has(i)} onClick={() => choose(side, i)} data-pair={side} data-pair-id={i}
      data-state={done.has(i) ? 'ok' : bad && (side === 'l' ? bad.l : bad.r) === i ? 'bad' : undefined}
      className={`flex min-h-[64px] w-full items-center gap-2 rounded-xl border-2 px-4 py-3 text-left text-lg font-semibold leading-snug transition sm:text-xl ${cls(side, i)}`}>
      {done.has(i) && <Check size={22} className="shrink-0" />}<span>{text}</span>
    </button>
  );

  return (
    <div>
      <p className="mb-3 text-center text-base text-navy-500">{t('games.quick.pick')} · {t('games.quick.of', { i: right_, n: terms.length })}</p>
      <div className="grid grid-cols-2 gap-3 sm:gap-5">
        <div className="space-y-3">{left.map((i) => cell('l', i, tr(terms[i].term)))}</div>
        <div className="space-y-3">{right.map((i) => cell('r', i, tr(terms[i].def)))}</div>
      </div>
      {right_ === terms.length && terms.length > 0 && <Finished><div className="mt-1 text-xl text-ink">{t('games.quick.result', { s: right_ * QUICK_POINTS, max: terms.length * QUICK_POINTS })}</div></Finished>}
    </div>
  );
}

/* ─────────────── 2. To‘g‘rimi yoki Xato? ─────────────── */
function TFBoard({ items, onRight }: { items: Statement[]; onRight: () => void }) {
  const { t, tr } = useI18n();
  const deck = useMemo(() => shuffle(items), [items]);
  const [i, setI] = useState(0);
  const [ans, setAns] = useState<boolean | null>(null);
  const [right, setRight] = useState(0);
  const cur = deck[i];
  const finished = i >= deck.length;

  const answer = (v: boolean) => {
    if (ans !== null || !cur) return;
    setAns(v);
    if (v === cur.isTrue) { setRight((n) => n + 1); onRight(); }
  };
  const next = () => { setAns(null); setI((n) => n + 1); };

  if (finished) return <Finished><div className="mt-1 text-xl text-ink">{t('games.quick.result', { s: right * QUICK_POINTS, max: deck.length * QUICK_POINTS })}</div></Finished>;
  const ok = ans !== null && ans === cur.isTrue;
  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-2 text-center text-base font-semibold text-navy-500">{t('games.quick.of', { i: i + 1, n: deck.length })}</div>
      <div className="rounded-2xl border-2 border-parchment-300 bg-white px-5 py-8 text-center font-display text-2xl font-semibold leading-snug text-navy sm:text-3xl" data-tf-text>
        {tr(cur.text)}
      </div>
      <div className="mt-5 grid grid-cols-2 gap-4">
        {([true, false] as const).map((v) => {
          const chosen = ans === v;
          const correct = ans !== null && cur.isTrue === v;
          const tone = ans === null ? (v ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-red-700 hover:bg-red-800')
            : correct ? 'bg-emerald-600 ring-4 ring-emerald-300' : chosen ? 'bg-red-700 ring-4 ring-red-300' : 'bg-navy-500/40';
          return (
            <button key={String(v)} onClick={() => answer(v)} disabled={ans !== null} data-tf={v ? 'true' : 'false'}
              className={`flex min-h-[84px] items-center justify-center gap-3 rounded-2xl text-2xl font-bold text-white transition sm:text-3xl ${tone}`}>
              {v ? <ThumbsUp size={30} /> : <ThumbsDown size={30} />}{v ? t('games.quick.yes') : t('games.quick.no')}
            </button>
          );
        })}
      </div>
      {ans !== null && (
        <div className={`mt-5 rounded-2xl border-2 p-4 ${ok ? 'border-emerald-600 bg-emerald-50' : 'border-red-600 bg-red-50'}`} data-tf-result={ok ? 'ok' : 'bad'}>
          <div className={`flex items-center gap-2 text-2xl font-bold ${ok ? 'text-emerald-800' : 'text-red-800'}`}>
            {ok ? <Check size={26} /> : <X size={26} />}{ok ? t('games.quick.right') : t('games.quick.wrong')}
          </div>
          {tr(cur.explain) && <p className="mt-2 text-lg leading-relaxed text-ink sm:text-xl" data-tf-explain>{tr(cur.explain)}</p>}
          <div className="mt-3 text-right"><button className="btn-primary text-lg" onClick={next} data-tf-next>{t('games.quick.next')}</button></div>
        </div>
      )}
    </div>
  );
}

/* ─────────────── 3. Ketma-ketlikni joylashtir ─────────────── */
/** up to 5 events with distinct years, kept in chronological order */
export function orderDeck(events: HistEvent[]): HistEvent[] {
  const seen = new Set<number>();
  return [...events].sort((a, b) => a.year - b.year).filter((e) => (seen.has(e.year) ? false : (seen.add(e.year), true))).slice(0, 5);
}

function OrderBoard({ events, onRight }: { events: HistEvent[]; onRight: () => void }) {
  const { t, tr } = useI18n();
  const sorted = useMemo(() => orderDeck(events), [events]);
  const shown = useMemo(() => {
    let s = shuffle(sorted.map((_, i) => i));
    if (s.length > 1 && s.every((v, i) => v === i)) s = [...s.slice(1), s[0]];
    return s;
  }, [sorted]);
  /** rank given by the player to each event index (1-based) */
  const [num, setNum] = useState<Record<number, number>>({});
  const [checked, setChecked] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);
  const [rightN, setRightN] = useState(0);
  const placed = Object.keys(num).length;

  const tap = (i: number) => {
    if (checked) return;
    setNum((n) => {
      const c = { ...n };
      if (c[i]) { // remove and close the gap
        const k = c[i]; delete c[i];
        for (const key of Object.keys(c)) if (c[+key] > k) c[+key] -= 1;
      } else c[i] = Object.keys(c).length + 1;
      return c;
    });
  };
  /** drag one card onto another: swap their numbers (or give the target's number) */
  const drop = (target: number) => {
    if (drag === null || drag === target || checked) return;
    setNum((n) => {
      const c = { ...n };
      const a = c[drag]; const b = c[target];
      if (b) { c[drag] = b; if (a) c[target] = a; else delete c[target]; }
      return c;
    });
    setDrag(null);
  };
  const check = () => {
    if (checked || placed < sorted.length) return;
    let n = 0;
    sorted.forEach((_, i) => { if (num[i] === i + 1) n += 1; });
    for (let k = 0; k < n; k++) onRight();
    setRightN(n);
    setChecked(true);
  };

  const year = (e: HistEvent) => (e.label ? tr(e.label) : String(e.year));
  return (
    <div className="mx-auto max-w-4xl">
      <p className="mb-3 text-center text-base text-navy-500">{t('games.quick.tapOrder')}</p>
      <div className="space-y-3">
        {shown.map((i) => {
          const n = num[i];
          const ok = checked && n === i + 1;
          const tone = checked ? (ok ? 'border-emerald-600 bg-emerald-50' : 'border-red-600 bg-red-50') : n ? 'border-bronze bg-bronze/10' : 'border-parchment-300 bg-white hover:border-bronze';
          return (
            <button key={i} onClick={() => tap(i)} draggable={!checked} onDragStart={() => setDrag(i)} onDragOver={(e) => e.preventDefault()} onDrop={() => drop(i)}
              data-order-item={i} data-order-num={n ?? ''} data-state={checked ? (ok ? 'ok' : 'bad') : undefined}
              className={`flex min-h-[72px] w-full items-center gap-4 rounded-2xl border-2 px-4 py-3 text-left transition ${tone}`}>
              <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-full font-display text-2xl font-bold ${n ? (checked ? (ok ? 'bg-emerald-600 text-white' : 'bg-red-700 text-white') : 'bg-navy text-parchment') : 'border-2 border-dashed border-navy-500/40 text-navy-500/50'}`}>
                {n ?? '?'}
              </span>
              <span className="flex-1 text-lg font-semibold leading-snug text-ink sm:text-xl">{tr(sorted[i].text)}</span>
              {checked && <span className="shrink-0 text-right text-base font-bold text-navy">{ok ? <Check size={24} className="text-emerald-700" /> : <span className="text-red-800">→ {i + 1}</span>}<span className="block text-sm font-semibold text-bronze-dark">{year(sorted[i])}</span></span>}
            </button>
          );
        })}
      </div>
      {!checked && (
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <button className="btn-ghost text-lg" onClick={() => setNum({})} disabled={!placed}>{t('games.quick.clear')}</button>
          <button className="btn-gold px-8 py-3 text-xl" onClick={check} disabled={placed < sorted.length} data-order-check><Check size={22} />{t('games.quick.check')}</button>
        </div>
      )}
      {checked && (
        <Finished>
          <div className="mt-1 text-xl text-ink">{t('games.quick.result', { s: rightN * QUICK_POINTS, max: sorted.length * QUICK_POINTS })}</div>
          <div className="mt-3 text-left">
            <div className="mb-1 text-base font-bold text-navy">{t('games.quick.order')}:</div>
            <ol className="space-y-1 text-lg text-ink">{sorted.map((e, k) => <li key={k}><b>{k + 1}.</b> {year(e)} — {tr(e.text)}</li>)}</ol>
          </div>
        </Finished>
      )}
    </div>
  );
}
