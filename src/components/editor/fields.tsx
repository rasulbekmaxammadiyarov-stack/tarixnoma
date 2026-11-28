import { useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useI18n } from '@/i18n';
import { l, type HistEvent, type L, type Term } from '@/data/types';
import { yearLabel } from '@/data/resources';

type K = 'uz' | 'kaa' | 'ru';
const KEYS: K[] = ['uz', 'kaa', 'ru'];
const CODE: Record<K, string> = { uz: 'UZ', kaa: 'QQ', ru: 'RU' };
const LangBadge = ({ k }: { k: K }) => (
  <span className={`absolute left-2 top-2 z-10 rounded px-1 text-[9px] font-bold tracking-wider ${k === 'uz' ? 'bg-navy text-parchment' : k === 'kaa' ? 'bg-bronze text-white' : 'bg-[#1F4E8C] text-white'}`}>{CODE[k]}</span>
);

/** Side-by-side Uzbek / Karakalpak inputs for one bilingual value. */
export function BiInput({ label, value, onChange, multiline = false, rows = 2, placeholder, required }: {
  label?: string; value: L | undefined; onChange: (v: L) => void; multiline?: boolean; rows?: number; placeholder?: string; required?: boolean;
}) {
  const v = value ?? l('', '');
  const cls = 'input !pl-9';
  return (
    <div>
      {label && <span className="label">{label}{required && ' *'}</span>}
      <div className="grid gap-2 sm:grid-cols-3">
        {KEYS.map((k) => (
          <div key={k} className="relative">
            <LangBadge k={k} />
            {multiline
              ? <textarea className={`${cls} resize-y`} rows={rows} value={v[k] ?? ''} placeholder={k === 'uz' ? placeholder : undefined} onChange={(e) => onChange({ ...v, [k]: e.target.value })} aria-label={`${label ?? ''} (${k})`} />
              : <input className={cls} value={v[k] ?? ''} placeholder={k === 'uz' ? placeholder : undefined} onChange={(e) => onChange({ ...v, [k]: e.target.value })} aria-label={`${label ?? ''} (${k})`} />}
          </div>
        ))}
      </div>
    </div>
  );
}

const toText = (items: L[], k: K) => items.map((x) => x[k] ?? '').join('\n');
type Raw = Record<K, string>;
function parseLines(raw: Raw): L[] {
  const a = raw.uz.split('\n'), b = raw.kaa.split('\n'), c = raw.ru.split('\n');
  const out: L[] = [];
  for (let i = 0; i < Math.max(a.length, b.length, c.length); i++) {
    const item = l((a[i] ?? '').trim(), (b[i] ?? '').trim(), (c[i] ?? '').trim());
    if (item.uz || item.kaa || item.ru) out.push(item);
  }
  return out;
}
const rawOf = (v: L[]): Raw => ({ uz: toText(v, 'uz'), kaa: toText(v, 'kaa'), ru: toText(v, 'ru') });
/** A list of bilingual lines edited as two textareas (one line = one item). */
export function BiLines({ label, value, onChange, rows = 4 }: { label: string; value: L[]; onChange: (v: L[]) => void; rows?: number }) {
  // raw text is kept locally so empty lines can be typed; parsed items flow upward
  const [raw, setRaw] = useState<Raw>(() => rawOf(value));
  // resync when the list changes from outside (e.g. the parent row was reordered)
  if (JSON.stringify(parseLines(raw)) !== JSON.stringify(parseLines(rawOf(value)))) {
    setRaw(rawOf(value));
  }
  const update = (k: K, text: string) => {
    const next = { ...raw, [k]: text };
    setRaw(next);
    onChange(parseLines(next));
  };
  return (
    <div>
      <span className="label">{label}</span>
      <div className="grid gap-2 sm:grid-cols-3">
        {KEYS.map((k) => (
          <div key={k} className="relative">
            <LangBadge k={k} />
            <textarea className="input resize-y !pl-9 leading-relaxed" rows={rows} value={raw[k]} onChange={(e) => update(k, e.target.value)} aria-label={`${label} (${k})`} />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Generic reorderable list editor with add / move / delete controls. */
export function ListEditor<T>({ label, items, onChange, make, render, addLabel, compact = false }: {
  label: string; items: T[]; onChange: (v: T[]) => void; make: () => T;
  render: (item: T, set: (v: T) => void, i: number) => ReactNode; addLabel?: string; compact?: boolean;
}) {
  const { t } = useI18n();
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="label !mb-0">{label} <span className="ml-1 rounded-full bg-parchment-200 px-1.5 text-navy-500">{items.length}</span></span>
      </div>
      {items.length === 0 && <p className="rounded-lg border border-dashed border-parchment-400 px-3 py-3 text-center text-sm text-navy-300">{t('editor.empty')}</p>}
      <ol className="space-y-2">
        {items.map((item, i) => (
          <li key={i} className={`flex gap-2 rounded-xl border border-parchment-300 bg-parchment-50 ${compact ? 'p-2' : 'p-3'}`}>
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-navy font-crest text-xs font-bold text-parchment">{i + 1}</span>
            <div className="min-w-0 flex-1">{render(item, (v) => onChange(items.map((x, j) => (j === i ? v : x))), i)}</div>
            <div className="flex shrink-0 flex-col gap-0.5">
              <button type="button" className="rounded p-1 text-navy-500 hover:bg-parchment-200 disabled:opacity-30" disabled={i === 0} onClick={() => move(i, -1)} title={t('common.moveUp')} aria-label={t('common.moveUp')}><ArrowUp size={15} /></button>
              <button type="button" className="rounded p-1 text-navy-500 hover:bg-parchment-200 disabled:opacity-30" disabled={i === items.length - 1} onClick={() => move(i, 1)} title={t('common.moveDown')} aria-label={t('common.moveDown')}><ArrowDown size={15} /></button>
              <button type="button" className="rounded p-1 text-navy-500 hover:bg-red-50 hover:text-red-600" onClick={() => onChange(items.filter((_, j) => j !== i))} title={t('common.delete')} aria-label={t('common.delete')}><Trash2 size={15} /></button>
            </div>
          </li>
        ))}
      </ol>
      <button type="button" className="btn-outline mt-2 !py-1.5" onClick={() => onChange([...items, make()])}><Plus size={15} />{addLabel ?? t('common.add')}</button>
    </div>
  );
}

export function EventsEditor({ label, items, onChange }: { label: string; items: HistEvent[]; onChange: (v: HistEvent[]) => void }) {
  const { t, lang } = useI18n();
  return (
    <ListEditor label={label} items={items} onChange={onChange} compact make={() => ({ year: new Date().getFullYear(), text: l('', '') })}
      render={(e, set) => (
        <div className="grid gap-2 sm:grid-cols-[120px_1fr]">
          <label className="block">
            <span className="sr-only">{t('editor.year')}</span>
            <input type="number" className="input font-crest font-bold" value={Number.isFinite(e.year) ? e.year : ''} title={t('editor.yearHint')}
              onChange={(ev) => set({ ...e, year: ev.target.value === '' ? 0 : Number(ev.target.value) })} aria-label={t('editor.year')} />
            <span className="mt-0.5 block text-[10px] text-navy-500">{yearLabel(e.year, lang)}</span>
          </label>
          <BiInput value={e.text} onChange={(text) => set({ ...e, text })} placeholder={t('editor.eventText')} />
        </div>
      )} />
  );
}

export function TermsEditor({ label, items, onChange }: { label: string; items: Term[]; onChange: (v: Term[]) => void }) {
  const { t } = useI18n();
  return (
    <ListEditor label={label} items={items} onChange={onChange} compact make={() => ({ term: l('', ''), def: l('', '') })}
      render={(x, set) => (
        <div className="space-y-2">
          <BiInput value={x.term} onChange={(term) => set({ ...x, term })} placeholder={t('editor.term')} />
          <BiInput value={x.def} onChange={(def) => set({ ...x, def })} placeholder={t('editor.def')} multiline rows={2} />
        </div>
      )} />
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4">
      <h3 className="flex items-center gap-3 font-display text-lg font-semibold text-navy">
        {title}<span className="meander h-3 flex-1 opacity-40" />
      </h3>
      {children}
    </section>
  );
}
