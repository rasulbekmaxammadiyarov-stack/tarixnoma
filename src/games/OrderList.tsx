import { useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react';
import type { HistEvent } from '@/data/types';
import { useI18n } from '@/i18n';
import { yearLabel } from '@/data/resources';

/** Reorderable list: HTML5 drag & drop on desktop, ↑/↓ buttons on touch devices. */
export default function OrderList({ items, onChange, checked, big = false }: {
  items: HistEvent[]; onChange: (next: HistEvent[]) => void; checked: boolean; big?: boolean;
}) {
  const { tr, lang } = useI18n();
  const [drag, setDrag] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const sorted = [...items].sort((a, b) => a.year - b.year);

  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.length || from === to) return;
    const next = [...items];
    const [x] = next.splice(from, 1);
    next.splice(to, 0, x);
    onChange(next);
  };

  return (
    <ol className="space-y-2">
      {items.map((e, i) => {
        const ok = checked && sorted[i] === e;
        const bad = checked && sorted[i] !== e;
        return (
          <li key={`${e.year}-${e.text.uz}`}
            draggable={!checked}
            onDragStart={() => setDrag(i)}
            onDragOver={(ev) => { ev.preventDefault(); setOver(i); }}
            onDragLeave={() => setOver((o) => (o === i ? null : o))}
            onDrop={(ev) => { ev.preventDefault(); if (drag !== null) move(drag, i); setDrag(null); setOver(null); }}
            onDragEnd={() => { setDrag(null); setOver(null); }}
            className={`flex items-center gap-3 rounded-xl border-2 bg-parchment-50 px-3 py-2.5 text-ink transition
              ${over === i && drag !== i ? 'border-bronze border-dashed' : 'border-parchment-300'}
              ${drag === i ? 'opacity-40' : ''} ${ok ? '!border-emerald-600 !bg-emerald-50' : ''} ${bad ? '!border-red-500 !bg-red-50 animate-shake' : ''}
              ${checked ? '' : 'cursor-grab active:cursor-grabbing'}`}>
            <span className={`grid shrink-0 place-items-center rounded-full bg-navy font-crest font-bold text-parchment ${big ? 'h-10 w-10 text-lg' : 'h-7 w-7 text-sm'}`}>{i + 1}</span>
            {!checked && <GripVertical size={18} className="hidden shrink-0 text-navy-300 sm:block" />}
            <span className={`flex-1 ${big ? 'text-xl sm:text-2xl' : 'text-sm sm:text-base'}`}>{tr(e.text)}</span>
            {checked && <span className={`shrink-0 font-crest font-bold ${ok ? 'text-emerald-700' : 'text-red-600'} ${big ? 'text-xl' : 'text-sm'}`}>{yearLabel(e.year, lang)}</span>}
            {!checked && (
              <span className="flex shrink-0 flex-col">
                <button className="rounded p-0.5 text-navy-500 hover:bg-parchment-200 disabled:opacity-30" disabled={i === 0} onClick={() => move(i, i - 1)} aria-label="↑"><ArrowUp size={16} /></button>
                <button className="rounded p-0.5 text-navy-500 hover:bg-parchment-200 disabled:opacity-30" disabled={i === items.length - 1} onClick={() => move(i, i + 1)} aria-label="↓"><ArrowDown size={16} /></button>
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
