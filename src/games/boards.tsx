/*
 * The boards that are more than "pick one option": matching pairs, two columns, memory cards, flash cards,
 * putting things in order and the typed short answer. Each board plays one turn and reports how much of it was
 * right (0..1) through onDone — the contest frame turns that into points for the active player.
 */
import { useMemo, useState } from 'react';
import { ArrowRight, Check, Eye, RotateCcw, Send, ThumbsDown, ThumbsUp, Undo2, X } from 'lucide-react';
import type { L } from '@/data/types';
import { useI18n } from '@/i18n';
import { shuffle } from '@/lib/export';
import { shortOk, type Item } from './deck';

type Cx = (v: L | undefined) => string;
interface BoardProps<T extends Item['t']> { item: Extract<Item, { t: T }>; cx: Cx; onDone: (fraction: number) => void; done: boolean }

const chip = 'rounded-2xl border-2 px-4 py-3 text-left text-lg font-semibold leading-snug transition sm:text-xl';
const TONES = ['bg-sky-100 border-sky-500', 'bg-amber-100 border-amber-500', 'bg-violet-100 border-violet-500', 'bg-lime-100 border-lime-600', 'bg-rose-100 border-rose-500', 'bg-teal-100 border-teal-500'];

function CheckButton({ disabled, onClick }: { disabled: boolean; onClick: () => void }) {
  const { t } = useI18n();
  return <button type="button" className="btn-gold px-6 py-3 text-lg" disabled={disabled} onClick={onClick} data-board-check><Check size={20} />{t('contest.check')}</button>;
}

/* ── matching pairs (person ↔ event, term ↔ definition, cause ↔ effect) ── */
export function MatchBoard({ item, cx, onDone, done }: BoardProps<'match'>) {
  const { t } = useI18n();
  const right = useMemo(() => shuffle(item.pairs.map((_, i) => i)), [item]);
  const [sel, setSel] = useState<number | null>(null);
  const [link, setLink] = useState<Record<number, number>>({}); // left index → right pair index
  const used = new Set(Object.values(link));
  const pickRight = (j: number) => {
    if (done || sel === null) return;
    setLink((l) => { const n = { ...l }; for (const k of Object.keys(n)) if (n[+k] === j) delete n[+k]; n[sel] = j; return n; });
    setSel(null);
  };
  const tone = (i: number) => TONES[i % TONES.length];
  const check = () => onDone(item.pairs.filter((_, i) => link[i] === i).length / item.pairs.length);
  return (
    <div data-board="match">
      <p className="mb-3 text-base text-navy-500">{t('contest.matchHint')}</p>
      <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr] md:items-start">
        <div className="space-y-2">
          {item.pairs.map((p, i) => {
            const ok = done && link[i] === i, bad = done && link[i] !== i;
            return (
              <button key={i} type="button" disabled={done} onClick={() => setSel(sel === i ? null : i)} data-left={i} data-linked={link[i] ?? undefined}
                className={`${chip} flex w-full items-center gap-2 ${ok ? 'border-emerald-600 bg-emerald-50' : bad ? 'border-red-500 bg-red-50' : link[i] !== undefined ? tone(i) : sel === i ? 'border-navy bg-navy text-parchment' : 'border-parchment-300 bg-white hover:border-bronze'}`}>
                <span className="flex-1">{cx(p.a)}</span>
                {done && <span className="text-sm font-normal text-emerald-800">→ {cx(p.b)}</span>}
              </button>
            );
          })}
        </div>
        <ArrowRight className="mx-auto hidden text-bronze md:block" size={32} />
        <div className="space-y-2">
          {right.map((j) => {
            const owner = Object.entries(link).find(([, v]) => v === j)?.[0];
            return (
              <button key={j} type="button" disabled={done || sel === null} onClick={() => pickRight(j)} data-right={j}
                className={`${chip} w-full ${owner !== undefined ? tone(+owner) : 'border-parchment-300 bg-white'} ${sel !== null && !done ? 'hover:border-bronze hover:shadow-card' : ''}`}>
                {cx(item.pairs[j].b)}
              </button>
            );
          })}
        </div>
      </div>
      {!done && <div className="mt-4 flex justify-end gap-2">
        <button type="button" className="btn-ghost" onClick={() => { setLink({}); setSel(null); }}><Undo2 size={18} />{t('contest.clear')}</button>
        <CheckButton disabled={used.size < item.pairs.length} onClick={check} />
      </div>}
    </div>
  );
}

/* ── two columns: sort the signs ── */
export function ColumnsBoard({ item, cx, onDone, done }: BoardProps<'columns'>) {
  const [put, setPut] = useState<Record<number, number>>({});
  const all = item.items.every((_, i) => put[i] !== undefined);
  const check = () => onDone(item.items.filter((x, i) => put[i] === x.col).length / item.items.length);
  return (
    <div data-board="columns">
      <div className="grid gap-3 sm:grid-cols-2">
        {item.cols.map((c, ci) => (
          <div key={ci} className={`rounded-2xl border-2 p-3 ${ci === 0 ? 'border-sky-500 bg-sky-50' : 'border-amber-500 bg-amber-50'}`} data-col={ci}>
            <div className="mb-2 font-display text-xl font-bold text-navy">{cx(c)}</div>
            <div className="min-h-[48px] space-y-1.5">
              {item.items.map((x, i) => (put[i] === ci ? (
                <button key={i} type="button" disabled={done} onClick={() => setPut((p) => { const n = { ...p }; delete n[i]; return n; })}
                  className={`${chip} block w-full !py-2 text-base ${done ? (x.col === ci ? 'border-emerald-600 bg-emerald-100' : 'border-red-500 bg-red-100') : 'border-parchment-300 bg-white'}`} data-placed={i}>
                  {cx(x.x)}{done && x.col !== ci && <X size={16} className="ml-2 inline text-red-600" />}
                </button>
              ) : null))}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {item.items.map((x, i) => (put[i] === undefined ? (
          <div key={i} className="flex items-center gap-1 rounded-2xl border-2 border-parchment-300 bg-white p-1 pl-3" data-item={i}>
            <span className="text-lg font-semibold text-ink">{cx(x.x)}</span>
            <button type="button" disabled={done} onClick={() => setPut((p) => ({ ...p, [i]: 0 }))} className="rounded-xl bg-sky-600 px-3 py-1.5 font-bold text-white" data-to={0}>A</button>
            <button type="button" disabled={done} onClick={() => setPut((p) => ({ ...p, [i]: 1 }))} className="rounded-xl bg-amber-600 px-3 py-1.5 font-bold text-white" data-to={1}>B</button>
          </div>
        ) : null))}
      </div>
      {!done && <div className="mt-4 flex justify-end"><CheckButton disabled={!all} onClick={check} /></div>}
    </div>
  );
}

/* ── memory cards: open two, keep a pair ── */
export function MemoryBoard({ item, cx, onDone, done }: BoardProps<'memory'>) {
  const { t } = useI18n();
  const cards = useMemo(() => shuffle(item.pairs.flatMap((p, i) => [{ pair: i, text: p.a, side: 0 }, { pair: i, text: p.b, side: 1 }])), [item]);
  const [open, setOpen] = useState<number[]>([]);
  const [found, setFound] = useState<number[]>([]);
  const [tries, setTries] = useState(0);
  const flip = (k: number) => {
    if (done || open.includes(k) || found.includes(cards[k].pair) || open.length >= 2) return;
    const next = [...open, k];
    setOpen(next);
    if (next.length === 2) {
      const n = tries + 1; setTries(n);
      const hit = cards[next[0]].pair === cards[next[1]].pair;
      window.setTimeout(() => {
        setOpen([]);
        if (hit) {
          const f = [...found, cards[next[0]].pair]; setFound(f);
          // perfect play = one try per pair; every extra try costs a little
          if (f.length === item.pairs.length) onDone(Math.max(0.2, Math.min(1, item.pairs.length / n + 0.0001)));
        }
      }, hit ? 350 : 900);
    }
  };
  return (
    <div data-board="memory">
      <p className="mb-3 text-base text-navy-500">{t('contest.memoryHint', { n: tries })}</p>
      <div className={`grid gap-3 ${cards.length > 8 ? 'grid-cols-3 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-3'}`}>
        {cards.map((c, k) => {
          const shown = done || open.includes(k) || found.includes(c.pair);
          return (
            <button key={k} type="button" onClick={() => flip(k)} data-card={k} data-pair={shown ? c.pair : undefined}
              className={`grid min-h-[96px] place-items-center rounded-2xl border-2 p-3 text-center text-lg font-semibold transition ${found.includes(c.pair) ? 'border-emerald-600 bg-emerald-50 text-emerald-900' : shown ? 'animate-pop border-bronze bg-bronze-pale text-navy' : 'border-navy bg-navy text-bronze-light hover:shadow-lift'}`}>
              {shown ? cx(c.text) : <span className="font-crest text-3xl">?</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ── flash card: say it, flip it, the teacher marks it ── */
export function FlashBoard({ item, cx, onDone, done }: BoardProps<'flash'>) {
  const { t } = useI18n();
  const [flipped, setFlipped] = useState(false);
  return (
    <div data-board="flash">
      <div className="mx-auto max-w-2xl [perspective:1200px]">
        <button type="button" onClick={() => setFlipped(true)} disabled={flipped} data-flash={flipped ? 'back' : 'front'}
          className={`relative grid min-h-[220px] w-full place-items-center rounded-3xl border-4 p-6 text-center shadow-lift transition duration-500 [transform-style:preserve-3d] ${flipped ? 'border-emerald-600 bg-emerald-50 [transform:rotateY(180deg)]' : 'border-navy bg-white'}`}>
          <span className={`font-display text-3xl font-bold text-navy sm:text-4xl ${flipped ? '[transform:rotateY(180deg)]' : ''}`}>{flipped ? cx(item.back) : cx(item.front)}</span>
          {!flipped && <span className="absolute bottom-3 right-4 flex items-center gap-1 text-sm font-semibold text-bronze-dark"><RotateCcw size={16} />{t('contest.flip')}</span>}
        </button>
      </div>
      {flipped && !done && (
        <div className="mt-4 flex justify-center gap-3">
          <button type="button" className="flex items-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3 text-xl font-bold text-white" onClick={() => onDone(1)} data-knew><ThumbsUp size={22} />{t('contest.knew')}</button>
          <button type="button" className="flex items-center gap-2 rounded-2xl bg-red-700 px-6 py-3 text-xl font-bold text-white" onClick={() => onDone(0)} data-didnt><ThumbsDown size={22} />{t('contest.didntKnow')}</button>
        </div>
      )}
    </div>
  );
}

/* ── put in order: dated events (chronology) or the words of a sentence ── */
export function OrderBoard({ item, cx, onDone, done }: BoardProps<'order'>) {
  const { t } = useI18n();
  const pool = useMemo(() => { let s = shuffle(item.parts.map((_, i) => i)); if (s.every((v, i) => v === i) && s.length > 1) s = [...s.slice(1), s[0]]; return s; }, [item]);
  const [seq, setSeq] = useState<number[]>([]);
  const check = () => onDone(seq.filter((v, i) => v === i || cx(item.parts[v]) === cx(item.parts[i])).length / item.parts.length);
  const okAt = (i: number) => seq[i] === i || cx(item.parts[seq[i]]) === cx(item.parts[i]);
  return (
    <div data-board="order">
      <p className="mb-2 text-base text-navy-500">{t(item.words ? 'contest.sentenceHint' : 'contest.orderHint')}</p>
      <div className={`min-h-[64px] rounded-2xl border-2 border-dashed border-bronze/50 bg-parchment-50 p-2 ${item.words ? 'flex flex-wrap gap-2' : 'space-y-2'}`} data-answer>
        {seq.map((v, i) => (
          <button key={i} type="button" disabled={done} onClick={() => setSeq((s) => s.filter((_, j) => j !== i))} data-placed={v}
            className={`${chip} ${item.words ? '!px-3 !py-2' : 'flex w-full items-center gap-3'} ${done ? (okAt(i) ? 'border-emerald-600 bg-emerald-50' : 'border-red-500 bg-red-50') : 'border-navy/30 bg-white'}`}>
            {!item.words && <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-navy text-base font-bold text-parchment">{i + 1}</span>}
            <span>{cx(item.parts[v])}</span>
            {done && item.labels?.[v] && <span className="ml-auto font-crest text-base text-bronze-dark">{cx(item.labels[v])}</span>}
          </button>
        ))}
      </div>
      <div className={`mt-3 ${item.words ? 'flex flex-wrap gap-2' : 'grid gap-2 sm:grid-cols-2'}`}>
        {pool.filter((v) => !seq.includes(v)).map((v) => (
          <button key={v} type="button" disabled={done} onClick={() => setSeq((s) => [...s, v])} data-part={v}
            className={`${chip} ${item.words ? '!px-3 !py-2' : ''} border-parchment-300 bg-white hover:border-bronze hover:shadow-card`}>{cx(item.parts[v])}</button>
        ))}
      </div>
      {done && seq.some((_, i) => !okAt(i)) && (
        <p className="mt-3 rounded-xl bg-emerald-50 px-4 py-2 text-lg text-emerald-900" data-right-order>
          <b>{t('contest.rightOrder')}:</b> {item.parts.map((p, i) => cx(p) + (item.labels?.[i] ? ` (${cx(item.labels[i])})` : '')).join(item.words ? ' ' : ' → ')}
        </p>
      )}
      {!done && <div className="mt-4 flex justify-end gap-2">
        <button type="button" className="btn-ghost" onClick={() => setSeq([])}><Undo2 size={18} />{t('contest.clear')}</button>
        <CheckButton disabled={seq.length < item.parts.length} onClick={check} />
      </div>}
    </div>
  );
}

/* ── typed short answer: the site checks; the teacher can still accept a different spelling ── */
export function ShortBoard({ item, cx, canAnswer, onChoose, done, picked }: { item: Extract<Item, { t: 'short' }>; cx: Cx; canAnswer: boolean; onChoose: (i: number) => void; done: boolean; picked: number | null }) {
  const { t } = useI18n();
  const [v, setV] = useState('');
  const [tried, setTried] = useState<string | null>(null);
  const send = () => { if (!v.trim()) return; const ok = shortOk(v, item.accept.map(cx)); setTried(v); onChoose(ok ? 0 : 1); setV(''); };
  return (
    <div data-board="short">
      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <input className="input min-w-0 flex-1 !py-3 text-2xl font-semibold" value={v} onChange={(e) => setV(e.target.value)} disabled={!canAnswer} placeholder={t('contest.typeAnswer')} data-short-input autoComplete="off" />
        <button type="submit" className="btn-gold px-6 text-lg" disabled={!canAnswer || !v.trim()} data-short-send><Send size={20} />{t('contest.answerBtn')}</button>
      </form>
      {tried !== null && picked === 1 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-lg text-navy" data-short-tried>
          <span>«{tried}»</span>
          {done && <button type="button" className="btn-outline !py-1.5 text-sm" onClick={() => onChoose(-2)} data-short-accept><Eye size={16} />{t('contest.acceptAnyway')}</button>}
        </div>
      )}
    </div>
  );
}
