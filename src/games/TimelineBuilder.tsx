import { useMemo, useState } from 'react';
import { Check, Hand } from 'lucide-react';
import type { HistEvent } from '@/data/types';
import { useI18n } from '@/i18n';
import { yearLabel } from '@/data/resources';
import { shuffle } from '@/lib/export';
import GameHud, { WinBanner } from './GameHud';
import { useGameClock } from './useGameClock';
import { useArena } from './arena';

const COUNT = 6;
const keyOf = (e: HistEvent) => `${e.year}|${e.text.uz}`;

export default function TimelineBuilder({ events }: { events: HistEvent[] }) {
  const { t, tr, lang } = useI18n();
  const arena = useArena();
  const [round, setRound] = useState(0);
  const deck = useMemo(() => {
    // unique years so the correct order is unambiguous
    const seen = new Set<number>();
    const uniq = shuffle(events).filter((e) => (seen.has(e.year) ? false : (seen.add(e.year), true)));
    return uniq.slice(0, COUNT);
  }, [events, round]);
  const sorted = useMemo(() => [...deck].sort((a, b) => a.year - b.year), [deck]);

  const [slots, setSlots] = useState<(HistEvent | null)[]>(() => Array(deck.length).fill(null));
  const [pool, setPool] = useState<HistEvent[]>(deck);
  const [selected, setSelected] = useState<HistEvent | null>(null);
  const [dragging, setDragging] = useState<HistEvent | null>(null);
  const [checked, setChecked] = useState(false);
  const [moves, setMoves] = useState(0);
  const [reveal, setReveal] = useState(false);
  const [curDeck, setCurDeck] = useState(deck);
  if (curDeck !== deck) { // new round → reset state synchronously
    setCurDeck(deck); setSlots(Array(deck.length).fill(null)); setPool(deck); setSelected(null); setChecked(false); setMoves(0); setReveal(false);
  }

  const wrong = checked ? slots.filter((s, i) => s && keyOf(s) !== keyOf(sorted[i])).length : 0;
  const allPlaced = slots.every(Boolean);
  const won = checked && allPlaced && wrong === 0;
  const clock = useGameClock(!won, round);

  const place = (ev: HistEvent, slotIdx: number) => {
    setChecked(false);
    setMoves((m) => m + 1);
    setSlots((prev) => {
      const next = [...prev];
      const from = next.findIndex((s) => s && keyOf(s) === keyOf(ev));
      const occupant = next[slotIdx];
      if (from >= 0) next[from] = occupant; // swap inside timeline
      else if (occupant) setPool((p) => [...p, occupant]);
      next[slotIdx] = ev;
      return next;
    });
    setPool((p) => p.filter((x) => keyOf(x) !== keyOf(ev)));
    setSelected(null);
  };
  const unplace = (slotIdx: number) => {
    const ev = slots[slotIdx];
    if (!ev) return;
    setChecked(false);
    setSlots((s) => s.map((x, i) => (i === slotIdx ? null : x)));
    setPool((p) => [...p, ev]);
  };

  // plain render function (not a component) so the dragged node is not remounted mid-drag
  const renderCard = (ev: HistEvent, inSlot?: boolean, idx?: number) => {
    const ok = checked && inSlot && idx !== undefined && keyOf(sorted[idx]) === keyOf(ev);
    const bad = checked && inSlot && !ok;
    return (
      <div
        key={keyOf(ev)}
        draggable
        onDragStart={(e) => { setDragging(ev); e.dataTransfer.setData('text/plain', keyOf(ev)); }}
        onDragEnd={() => setDragging(null)}
        onClick={(e) => {
          e.stopPropagation();
          if (inSlot && idx !== undefined) {
            if (selected && keyOf(selected) !== keyOf(ev)) place(selected, idx); else unplace(idx);
          } else setSelected(selected && keyOf(selected) === keyOf(ev) ? null : ev);
        }}
        className={`cursor-grab select-none rounded-lg border-2 bg-parchment-50 p-2.5 text-sm leading-snug sm:text-base shadow-sm transition active:cursor-grabbing
          ${selected && keyOf(selected) === keyOf(ev) ? 'border-bronze ring-2 ring-bronze-light/40' : 'border-parchment-300 hover:border-bronze/60'}
          ${ok ? '!border-emerald-600 !bg-emerald-50' : ''} ${bad ? '!border-red-500 !bg-red-50 animate-shake' : ''}`}>
        {tr(ev.text)}
        {ok && <div className="mt-1 font-crest text-xs font-bold text-emerald-700">{ev.label ? tr(ev.label) : yearLabel(ev.year, lang)}</div>}
      </div>
    );
  };

  return (
    <div>
      <GameHud onRestart={() => setRound((r) => r + 1)} stats={[{ label: t('common.score'), value: <span data-timeline-score>{checked ? `${deck.length - wrong}/${deck.length}` : '—'}</span> }, { label: t('common.time'), value: clock }, { label: t('common.moves'), value: moves }, { label: t('games.timeline.pool'), value: `${deck.length - pool.length}/${deck.length}` }]}>
        <button className="btn-primary" disabled={!allPlaced} onClick={() => { if (won) return; setChecked(true); const ok = slots.every((s, k) => s && keyOf(s) === keyOf(sorted[k])); arena.answered(ok, 20, { keepTurn: !ok }); }}><Check size={16} />{t('common.check')}</button>
      </GameHud>
      {won && <WinBanner text={t('games.timeline.allCorrect')} onRestart={() => setRound((r) => r + 1)} />}
      {checked && wrong > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg bg-red-50 px-3 py-2">
          <p className="flex-1 text-sm font-medium text-red-700">{t('games.timeline.someWrong', { n: wrong })}</p>
          {!reveal && <button className="btn-outline !py-1 text-sm" onClick={() => setReveal(true)} data-timeline-reveal>{t('games.showAnswer')}</button>}
        </div>
      )}
      {(won || reveal) && (
        <div className="mb-4 rounded-xl border border-parchment-300 bg-parchment-50 p-3 animate-fade-in" data-timeline-answer>
          <p className="label">{t('games.correctOrder')}</p>
          <ol className="grid gap-1.5">
            {sorted.map((ev, k) => {
              const ok = !!slots[k] && keyOf(slots[k]!) === keyOf(ev);
              return (
                <li key={keyOf(ev)} className={`flex items-start gap-3 rounded-lg border-l-4 bg-white px-3 py-2 ${ok ? 'border-emerald-600' : 'border-red-500'}`}>
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-navy text-sm font-bold text-parchment">{k + 1}</span>
                  <span className="shrink-0 font-crest font-bold text-bronze-dark tnum">{ev.label ? tr(ev.label) : yearLabel(ev.year, lang)}</span>
                  <span className="text-ink">{tr(ev.text)}</span>
                </li>
              );
            })}
          </ol>
        </div>
      )}
      <p className="mb-3 flex items-center gap-1.5 text-xs text-navy-500"><Hand size={14} />{t('games.timeline.tapHint')}</p>

      {/* Timeline */}
      <p className="label">{t('games.timeline.line')}</p>
      <div className="relative mb-6">
        <div className="absolute left-0 right-0 top-6 hidden h-1 rounded bg-gradient-to-r from-navy via-bronze to-bronze-light md:block" />
        <div className="grid gap-3 md:grid-cols-[repeat(var(--n),minmax(0,1fr))]" style={{ "--n": slots.length } as React.CSSProperties}>
          {slots.map((s, i) => (
            <div key={i}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); if (dragging) place(dragging, i); }}
              onClick={() => selected && place(selected, i)}
              className="relative flex gap-3 md:flex-col md:items-stretch md:gap-2">
              <div className="z-10 flex items-center gap-2 md:flex-col md:gap-1">
                <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-full border-4 border-parchment font-crest text-lg font-bold shadow ${s ? 'bg-bronze text-white' : 'bg-navy text-parchment'}`}>{i + 1}</span>
              </div>
              <div className={`min-h-[76px] flex-1 rounded-xl border-2 border-dashed p-1.5 transition ${selected || dragging ? 'border-bronze bg-bronze-pale/60' : 'border-parchment-400 bg-parchment-100/60'}`}>
                {s ? renderCard(s, true, i) : <div className="grid h-full min-h-[60px] place-items-center px-2 text-center text-xs text-navy-300">{t('games.timeline.dropHere')}</div>}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-2 hidden justify-between font-crest text-xs text-navy-500 md:flex"><span>← {t('games.timeline.older')}</span><span>{t('games.timeline.newer')} →</span></div>
      </div>

      {/* Pool */}
      {pool.length > 0 && (
        <>
          <p className="label">{t('games.timeline.pool')}</p>
          <div className="grid gap-2 rounded-xl border border-parchment-300 bg-parchment-200/50 p-3 sm:grid-cols-2 lg:grid-cols-3"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); if (dragging) { const i = slots.findIndex((x) => x && keyOf(x) === keyOf(dragging)); if (i >= 0) unplace(i); } }}>
            {pool.map((ev) => renderCard(ev))}
          </div>
        </>
      )}
    </div>
  );
}
