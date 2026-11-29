import { useMemo, useState } from 'react';
import type { Term } from '@/data/types';
import { useI18n } from '@/i18n';
import { shuffle } from '@/lib/export';
import GameHud, { WinBanner } from './GameHud';
import { useGameClock } from './useGameClock';
import { useArena } from './arena';

interface CardT { id: string; pair: number; kind: 'term' | 'def'; term: Term }
const PAIRS = 6;

export default function MatchingGame({ terms }: { terms: Term[] }) {
  const { t, tr } = useI18n();
  const arena = useArena();
  const [round, setRound] = useState(0);
  const cards = useMemo<CardT[]>(() => {
    const chosen = shuffle(terms).slice(0, PAIRS);
    return shuffle(chosen.flatMap((term, pair) => [
      { id: `${pair}-t`, pair, kind: 'term' as const, term },
      { id: `${pair}-d`, pair, kind: 'def' as const, term },
    ]));
  }, [terms, round]);

  const [flipped, setFlipped] = useState<string[]>([]);
  const [matched, setMatched] = useState<Set<number>>(new Set());
  const [miss, setMiss] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [curCards, setCurCards] = useState(cards);
  if (curCards !== cards) { setCurCards(cards); setFlipped([]); setMatched(new Set()); setMiss([]); setMoves(0); }

  const total = cards.length / 2;
  const won = matched.size === total && total > 0;
  const clock = useGameClock(!won, round);

  const flip = (c: CardT) => {
    if (matched.has(c.pair) || flipped.includes(c.id) || flipped.length === 2) return;
    const next = [...flipped, c.id];
    setFlipped(next);
    if (next.length === 2) {
      setMoves((m) => m + 1);
      const [a, b] = next.map((id) => cards.find((x) => x.id === id)!);
      if (a.pair === b.pair) {
        arena.award(10); // a found pair keeps the turn
        setTimeout(() => { setMatched((m) => new Set(m).add(a.pair)); setFlipped([]); }, 450);
      } else {
        setMiss(next);
        if (arena.autoTurn) arena.switchTurn();
        setTimeout(() => { setFlipped([]); setMiss([]); }, 1100);
      }
    }
  };

  return (
    <div>
      <GameHud onRestart={() => setRound((r) => r + 1)} stats={[{ label: t('common.time'), value: clock }, { label: t('common.moves'), value: moves }, { label: t('games.matching.pairs'), value: `${matched.size}/${total}` }]} />
      {won && <WinBanner text={t('games.matching.win')} onRestart={() => setRound((r) => r + 1)} />}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
        {cards.map((c) => {
          const open = flipped.includes(c.id) || matched.has(c.pair);
          const isMatched = matched.has(c.pair);
          return (
            <button key={c.id} onClick={() => flip(c)} className="group h-32 [perspective:900px] sm:h-36" aria-label={open ? tr(c.kind === 'term' ? c.term.term : c.term.def) : '?'}>
              <div className={`relative h-full w-full transition-transform duration-500 [transform-style:preserve-3d] ${open ? '[transform:rotateY(180deg)]' : ''} ${miss.includes(c.id) ? 'animate-shake' : ''}`}>
                {/* back */}
                <div className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-xl border-2 border-bronze/60 bg-navy [backface-visibility:hidden] group-hover:border-bronze-light">
                  <div className="meander-light absolute inset-x-0 top-2 opacity-50" /><div className="meander-light absolute inset-x-0 bottom-2 rotate-180 opacity-50" />
                  <span className="font-crest text-3xl font-bold text-bronze-light">?</span>
                </div>
                {/* face */}
                <div className={`absolute inset-0 flex flex-col items-center justify-center rounded-xl border-2 p-2.5 text-center [backface-visibility:hidden] [transform:rotateY(180deg)]
                  ${isMatched ? 'border-emerald-600 bg-emerald-50' : miss.includes(c.id) ? 'border-red-500 bg-red-50' : c.kind === 'term' ? 'border-bronze bg-bronze-pale' : 'border-navy-300 bg-parchment-50'}`}>
                  <span className="mb-1 text-[10px] font-bold uppercase tracking-widest text-navy-500">{c.kind === 'term' ? '★' : '≡'}</span>
                  <span className={c.kind === 'term' ? 'font-display text-base font-semibold text-navy sm:text-lg' : 'text-xs leading-snug text-ink sm:text-[13px]'}>
                    {tr(c.kind === 'term' ? c.term.term : c.term.def)}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
