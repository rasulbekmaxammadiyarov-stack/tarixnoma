import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronUp, Copy, Crown, Flag, Medal, Minus, Plus, RotateCcw, Shield, Trash2, Trophy, UserPlus, Users, X } from 'lucide-react';
import { useI18n } from '@/i18n';
import { useStore } from '@/context/store';
import { useDialog } from '@/context/dialog';
import { useOverlayRoot } from '@/lib/useOverlayRoot';
import { sfx } from '@/lib/sound';
import type { ScoreEntry } from '@/data/types';
import Modal from '../Modal';
import Confetti from '../students/Confetti';

const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Floating points tracker for teams or students during quizzes and games. */
export default function ScoreboardPanel() {
  const { t } = useI18n();
  const { score, setScore, classes } = useStore();
  const root = useOverlayRoot();
  const [name, setName] = useState('');
  const [summary, setSummary] = useState(false);
  const entries = score.entries;
  const top = Math.max(0, ...entries.map((e) => e.score));

  const update = (fn: (list: ScoreEntry[]) => ScoreEntry[]) => setScore((s) => ({ ...s, entries: fn(s.entries) }));
  const add = (names: string[]) => update((list) => {
    const have = new Set(list.map((e) => e.name));
    return [...list, ...names.map((n) => n.trim()).filter((n) => n && !have.has(n)).map((n) => ({ id: uid(), name: n, score: 0 }))];
  });
  const bump = (id: string, d: number) => { update((list) => list.map((e) => (e.id === id ? { ...e, score: e.score + d } : e))); if (d > 0) sfx.tick(); };
  const lastDraw = useMemo(() => classes.flatMap((c) => c.history ?? []).sort((a, b) => b.at - a.at)[0], [classes]);

  const panel = (
    <div className="print-hide fixed bottom-3 right-3 z-[66] w-[min(22rem,calc(100vw-1.5rem))] animate-fade-in" role="region" aria-label={t('score.title')}>
      <div className="frame plain overflow-hidden !rounded-2xl shadow-lift">
        <div className="flex items-center gap-2 bg-navy px-3 py-2 text-parchment">
          <Trophy size={18} className="text-bronze-light" />
          <input className="min-w-0 flex-1 bg-transparent font-display text-sm placeholder:text-parchment/50 focus:outline-none" value={score.title}
            onChange={(e) => setScore((s) => ({ ...s, title: e.target.value }))} placeholder={t('score.title')} aria-label={t('score.activity')} />
          <button className="rounded p-1 hover:bg-white/10" onClick={() => setScore((s) => ({ ...s, collapsed: !s.collapsed }))} aria-label={score.collapsed ? t('packs.expand') : t('packs.collapse')}>{score.collapsed ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</button>
          <button className="rounded p-1 hover:bg-white/10" onClick={() => setScore((s) => ({ ...s, open: false }))} aria-label={t('common.close')} title={t('score.hide')}><X size={16} /></button>
        </div>
        {!score.collapsed && (
          <div className="p-3">
            {entries.length === 0 && <p className="mb-2 text-xs text-navy-500">{t('score.emptyHint')}</p>}
            <div className="mb-2 flex flex-wrap gap-1.5">
              <button className="chip hover:border-bronze" onClick={() => add([t('games.truefalse.teamA'), t('games.truefalse.teamB')])}><Shield size={12} />{t('games.truefalse.teamA')} — {t('games.truefalse.teamB')}</button>
              {lastDraw && <button className="chip hover:border-bronze" onClick={() => add(lastDraw.names)} title={lastDraw.names.join(', ')}><Users size={12} />{t('score.lastDraw')}</button>}
            </div>
            <form className="mb-3 flex gap-1.5" onSubmit={(e) => { e.preventDefault(); add([name]); setName(''); }}>
              <input className="input !py-1.5" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('score.addPlaceholder')} aria-label={t('score.addPlaceholder')} />
              <button className="btn-outline !px-2.5 !py-1.5" aria-label={t('common.add')}><UserPlus size={15} /></button>
            </form>
            <ol className="scrollbar-thin max-h-[40vh] space-y-1.5 overflow-y-auto pr-0.5">
              {entries.map((e) => (
                <li key={e.id} className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 ${e.score === top && top > 0 ? 'border-bronze/60 bg-bronze-pale' : 'border-parchment-300 bg-parchment-50'}`}>
                  {e.score === top && top > 0 ? <Crown size={14} className="shrink-0 text-bronze" /> : <span className="w-3.5" />}
                  <input className="min-w-0 flex-1 truncate bg-transparent text-sm font-semibold text-navy focus:outline-none" value={e.name}
                    onChange={(ev) => update((list) => list.map((x) => (x.id === e.id ? { ...x, name: ev.target.value } : x)))} aria-label={t('score.name')} />
                  <button className="grid h-7 w-7 place-items-center rounded-md border border-parchment-300 text-navy-500 hover:bg-parchment-200" onClick={() => bump(e.id, -1)} aria-label="−1"><Minus size={13} /></button>
                  <span className="tnum w-9 text-center font-crest text-lg font-bold text-navy">{e.score}</span>
                  <button className="grid h-7 w-7 place-items-center rounded-md bg-navy text-parchment hover:bg-navy-900" onClick={() => bump(e.id, 1)} aria-label="+1"><Plus size={13} /></button>
                  <button className="tnum h-7 rounded-md bg-bronze px-1.5 text-xs font-bold text-white hover:bg-bronze-dark" onClick={() => bump(e.id, 5)} aria-label="+5">+5</button>
                  <button className="grid h-7 w-6 place-items-center rounded text-navy-300 hover:text-red-600" onClick={() => update((list) => list.filter((x) => x.id !== e.id))} aria-label={`${t('common.delete')}: ${e.name}`}><Trash2 size={13} /></button>
                </li>
              ))}
            </ol>
            {entries.length > 0 && (
              <div className="mt-3 flex items-center gap-2">
                <button className="btn-ghost !px-2 !py-1.5 text-xs" onClick={() => update((list) => list.map((e) => ({ ...e, score: 0 })))}><RotateCcw size={14} />{t('score.reset')}</button>
                <button className="btn-gold ml-auto !py-1.5" onClick={() => { setSummary(true); sfx.fanfare(); }}><Flag size={15} />{t('score.finish')}</button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {createPortal(panel, root)}
      {summary && <Summary onClose={() => setSummary(false)} />}
    </>
  );
}

/** End-of-activity results: podium, full ranking, copy as text. */
function Summary({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const { score, setScore } = useStore();
  const { toast } = useDialog();
  const root = useOverlayRoot();
  const ranked = [...score.entries].sort((a, b) => b.score - a.score);
  // competition ranking: equal scores share a place (1, 1, 3 …)
  const places: number[] = [];
  ranked.forEach((e, i) => places.push(i > 0 && e.score === ranked[i - 1].score ? places[i - 1] : i + 1));
  const medal = ['#D4A017', '#A8A9AD', '#B87333'];
  const date = new Date().toLocaleDateString();
  const text = [`${score.title || t('score.title')} — ${date}`, ...ranked.map((e, i) => `${places[i]}. ${e.name} — ${e.score}`)].join('\n');

  return createPortal(
    <Modal z="z-[72]" size="md" onClose={onClose} title={<span className="flex items-center gap-2"><Trophy size={20} className="text-bronze" />{t('score.summary')}</span>} subtitle={`${score.title || t('score.title')} · ${date}`}>
      <div className="relative overflow-hidden p-5 sm:p-6">
        <Confetti count={60} />
        <div className="relative flex items-end justify-center gap-3 pb-2 pt-2">
          {[1, 0, 2].map((i) => ranked[i] && (
            <div key={ranked[i].id} className="flex w-28 flex-col items-center text-center">
              <Medal size={i === 0 ? 40 : 30} style={{ color: medal[places[i] - 1] ?? '#94A3B8' }} />
              <p className="mt-1 line-clamp-2 font-display text-base font-semibold text-navy">{ranked[i].name}</p>
              <div className={`mt-2 flex w-full flex-col items-center justify-start rounded-t-lg pt-2 text-white ${i === 0 ? 'h-28 bg-bronze' : i === 1 ? 'h-20 bg-navy-500' : 'h-[4.25rem] bg-[#7C2D12]'}`}>
                <span className="tnum font-crest text-2xl font-bold">{ranked[i].score}</span>
                <span className="text-[10px] uppercase tracking-wider opacity-80">{t('score.place', { n: places[i] })}</span>
              </div>
            </div>
          ))}
        </div>
        <ol className="relative mt-4 divide-y divide-parchment-300 rounded-xl border border-parchment-300 bg-parchment-50">
          {ranked.map((e, i) => (
            <li key={e.id} className="flex items-center gap-3 px-3 py-2">
              <span className="tnum w-6 text-right font-crest font-bold text-navy-500">{places[i]}</span>
              <span className="flex-1 font-medium text-navy">{e.name}</span>
              <span className="tnum font-crest text-lg font-bold text-bronze-dark">{e.score}</span>
            </li>
          ))}
        </ol>
        <div className="relative mt-5 flex flex-wrap justify-end gap-2">
          <button className="btn-outline" onClick={async () => { try { await navigator.clipboard.writeText(text); toast(t('score.copied')); } catch { toast(t('score.copyFailed'), 'error'); } }}><Copy size={15} />{t('score.copy')}</button>
          <button className="btn-ghost" onClick={() => { setScore((s) => ({ ...s, entries: s.entries.map((e) => ({ ...e, score: 0 })) })); onClose(); }}><RotateCcw size={15} />{t('score.newRound')}</button>
          <button className="btn-primary" onClick={onClose}>{t('common.close')}</button>
        </div>
      </div>
    </Modal>,
    root,
  );
}
