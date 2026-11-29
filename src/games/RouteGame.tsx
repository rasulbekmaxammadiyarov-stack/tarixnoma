import { useEffect, useMemo, useState } from 'react';
import { Check, Route as RouteIcon } from 'lucide-react';
import type { HistEvent, RouteItem } from '@/data/types';
import type { GameMeta } from '@/data/gameMeta';
import { useI18n } from '@/i18n';
import { shuffle } from '@/lib/export';
import { sfx } from '@/lib/sound';
import OrderList from './OrderList';
import { useArena } from './arena';
import { Final } from './ChoiceGame';

/** Stops become pseudo-events whose "year" is their position, so OrderList can check the order. */
const asSteps = (r: RouteItem): HistEvent[] => r.stops.map((s, i) => ({ year: i + 1, text: s }));
function scrambled(r: RouteItem): HistEvent[] {
  const steps = asSteps(r);
  for (let k = 0; k < 6; k++) { const s = shuffle(steps); if (s.some((e, i) => e.year !== i + 1)) return s; }
  return [...steps].reverse();
}

/** «Yo‘nalish bo‘ylab sayohat»: put the stops of a route in order. */
export default function RouteGame({ routes, meta }: { routes: RouteItem[]; meta: GameMeta }) {
  const [round, setRound] = useState(0);
  return <Routes key={round} routes={routes} meta={meta} onRestart={() => setRound((r) => r + 1)} />;
}

function Routes({ routes, meta, onRestart }: { routes: RouteItem[]; meta: GameMeta; onRestart: () => void }) {
  const { t, tr } = useI18n();
  const arena = useArena();
  const deck = useMemo(() => shuffle(routes.filter((r) => r.stops.length >= 3)).slice(0, 5), [routes]);
  const [i, setI] = useState(0);
  const [items, setItems] = useState<HistEvent[]>(() => (deck[0] ? scrambled(deck[0]) : []));
  const [checked, setChecked] = useState(false);
  const route = deck[i];
  useEffect(() => { if (route) arena.newQuestion(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [i]);
  if (!route) return <Final onRestart={onRestart} />;

  const ok = checked && items.every((e, k) => e.year === k + 1);
  const check = () => {
    setChecked(true);
    const good = items.every((e, k) => e.year === k + 1);
    if (good) sfx.correct(); else sfx.wrong();
    arena.answered(good, meta.points);
  };
  const next = () => { const n = i + 1; setI(n); setChecked(false); if (deck[n]) setItems(scrambled(deck[n])); };

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-full bg-navy px-3 py-1 font-semibold text-parchment tnum">{t('arena.route')} {i + 1}/{deck.length}</span>
        <span className="rounded-full bg-bronze-pale px-3 py-1 font-semibold text-bronze-dark">{t('arena.answers')}: {arena.names[arena.turn]}</span>
      </div>
      <div className="mb-3 flex items-center gap-3 rounded-xl bg-navy px-4 py-3 text-parchment">
        <RouteIcon className="shrink-0 text-bronze-light" />
        <p className="font-display text-xl sm:text-2xl" data-question>{tr(route.title)}</p>
      </div>
      <p className="mb-2 text-sm text-navy-500">{t('arena.routeHint')}</p>
      <OrderList items={items} onChange={setItems} checked={checked} big />
      {!checked ? (
        <div className="mt-4 text-right"><button className="btn-gold" onClick={check}><Check size={16} />{t('common.check')}</button></div>
      ) : (
        <div className={`mt-4 flex flex-wrap items-center gap-3 rounded-xl border-l-4 px-4 py-3 ${ok ? 'border-emerald-600 bg-emerald-50' : 'border-red-500 bg-red-50'}`}>
          <p className={`flex-1 font-semibold ${ok ? 'text-emerald-800' : 'text-red-700'}`} role="status">{ok ? `${t('common.correct')} +${meta.points}` : t('arena.routeWrong')}</p>
          {route.note && <p className="w-full text-sm text-ink">{tr(route.note)}</p>}
          <button className="btn-primary" onClick={next}>{t('common.next')}</button>
        </div>
      )}
    </div>
  );
}
