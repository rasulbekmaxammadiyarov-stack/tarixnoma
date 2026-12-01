import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Copy, Crown, Flag, GraduationCap, GripVertical, Medal, Minus, PanelBottomClose, Plus, RotateCcw, Shield, Trash2, Trophy, UserPlus, Users, X } from 'lucide-react';
import { useI18n } from '@/i18n';
import { useStore } from '@/context/store';
import { useDialog } from '@/context/dialog';
import { useOverlayRoot } from '@/lib/useOverlayRoot';
import { sfx } from '@/lib/sound';
import { GRADES, type Grade, type ScoreEntry } from '@/data/types';
import Crest from '../Crest';
import Modal from '../Modal';
import Confetti from '../students/Confetti';

const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Clamp a panel position so the drag handle always stays on screen. */
function clamp(x: number, y: number, w: number, h: number) {
  const vw = window.innerWidth, vh = window.innerHeight;
  return { x: Math.min(Math.max(8, x), Math.max(8, vw - w - 8)), y: Math.min(Math.max(8, y), Math.max(8, vh - Math.min(h, 64) - 8)) };
}

/** Floating, draggable points tracker for teams or students during quizzes and games. */
export default function ScoreboardPanel() {
  const { t } = useI18n();
  const { score, setScore, classes } = useStore();
  const root = useOverlayRoot();
  const [name, setName] = useState('');
  const [summary, setSummary] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ dx: number; dy: number; id: number } | null>(null);
  const [livePos, setLivePos] = useState<{ x: number; y: number } | null>(null);
  const pos = livePos ?? score.pos ?? null;
  const tab = score.tab ?? 'scores';
  const entries = score.entries;
  const top = Math.max(0, ...entries.map((e) => e.score));
  const min = !!score.min;
  const [leaving, setLeaving] = useState(false);
  const leaveTimer = useRef<number>();
  /** slide the panel down to the corner pill; entries/title stay in the store (and localStorage) */
  const minimize = () => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setScore((s) => ({ ...s, min: true })); return; }
    setLeaving(true);
    window.clearTimeout(leaveTimer.current);
    leaveTimer.current = window.setTimeout(() => { setLeaving(false); setScore((s) => (s.open ? { ...s, min: true } : s)); }, 180);
  };
  const restore = () => { window.clearTimeout(leaveTimer.current); setLeaving(false); setScore((s) => ({ ...s, min: false })); };
  useEffect(() => () => window.clearTimeout(leaveTimer.current), []);

  // a primary click anywhere outside the panel slides it down — but not clicks inside it, while dragging,
  // on the buttons that open it, inside its results window or in a confirm dialog
  useEffect(() => {
    if (min || summary || livePos || leaving) return;
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || drag.current) return;
      const el = e.target as Element | null;
      if (!el?.isConnected || panelRef.current?.contains(el)) return;
      if (el.closest('[data-score-opener], [data-score-keep], [role=alertdialog]')) return;
      minimize();
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  }, [min, summary, livePos, leaving]); // eslint-disable-line react-hooks/exhaustive-deps

  // keep a saved position on screen after a resize / orientation change
  useEffect(() => {
    const h = () => setScore((s) => (s.pos && panelRef.current ? { ...s, pos: clamp(s.pos.x, s.pos.y, panelRef.current.offsetWidth, panelRef.current.offsetHeight) } : s));
    window.addEventListener('resize', h);
    return () => window.removeEventListener('resize', h);
  }, [setScore]);

  const onPointerDown = (e: React.PointerEvent) => {
    const el = panelRef.current; if (!el) return;
    const r = el.getBoundingClientRect();
    drag.current = { dx: e.clientX - r.left, dy: e.clientY - r.top, id: e.pointerId };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setLivePos({ x: r.left, y: r.top });
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current, el = panelRef.current;
    if (!d || d.id !== e.pointerId || !el) return;
    setLivePos(clamp(e.clientX - d.dx, e.clientY - d.dy, el.offsetWidth, el.offsetHeight));
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if (!drag.current || drag.current.id !== e.pointerId) return;
    drag.current = null;
    if (livePos) setScore((s) => ({ ...s, pos: livePos }));
    setLivePos(null);
  };
  const nudge = (e: React.KeyboardEvent) => {
    const el = panelRef.current; if (!el) return;
    const step = e.shiftKey ? 40 : 12;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!d) return;
    e.preventDefault();
    const r = el.getBoundingClientRect();
    setScore((s) => ({ ...s, pos: clamp(r.left + d[0], r.top + d[1], el.offsetWidth, el.offsetHeight) }));
  };

  const update = (fn: (list: ScoreEntry[]) => ScoreEntry[]) => setScore((s) => ({ ...s, entries: fn(s.entries) }));
  const add = (names: string[]) => update((list) => {
    const have = new Set(list.map((e) => e.name));
    return [...list, ...names.map((n) => n.trim()).filter((n) => n && !have.has(n)).map((n) => ({ id: uid(), name: n, score: 0 }))];
  });
  const bump = (id: string, d: number) => { if (!d) return; update((list) => list.map((e) => (e.id === id ? { ...e, score: e.score + d } : e))); if (d > 0) sfx.tick(); };
  /** award points to a roster student (creates their score row on first use) */
  const award = (st: { id: string; name: string }, group: string, d: number) => {
    if (!d) return;
    update((list) => (list.some((e) => e.ref === st.id)
      ? list.map((e) => (e.ref === st.id ? { ...e, score: e.score + d } : e))
      : [...list, { id: uid(), name: st.name, score: d, ref: st.id, group }]));
    if (d > 0) sfx.tick();
  };
  const lastDraw = useMemo(() => classes.flatMap((c) => c.history ?? []).sort((a, b) => b.at - a.at)[0], [classes]);

  const style: React.CSSProperties = pos ? { left: pos.x, top: pos.y } : { right: 12, bottom: 12 };
  const panel = (
    <div ref={panelRef} style={style} className={`print-hide fixed z-[66] w-[min(24rem,calc(100vw-1.5rem))] transition duration-200 ease-in ${livePos ? '' : 'animate-slide-up'} ${leaving ? 'pointer-events-none translate-y-8 opacity-0' : ''}`} role="region" aria-label={t('score.title')}>
      <div className={`frame plain overflow-hidden !rounded-2xl shadow-lift ${livePos ? 'ring-2 ring-bronze-light' : ''}`}>
        <div className="flex items-center gap-1.5 bg-navy px-2 py-2 text-parchment">
          <button className="cursor-grab touch-none rounded p-1 text-bronze-light hover:bg-white/10 active:cursor-grabbing" aria-label={t('score.drag')} title={t('score.drag')}
            onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onKeyDown={nudge}>
            <GripVertical size={18} />
          </button>
          <Trophy size={17} className="shrink-0 text-bronze-light" />
          <input className="min-w-0 flex-1 bg-transparent font-display text-sm placeholder:text-parchment/50 focus:outline-none" value={score.title}
            onChange={(e) => setScore((s) => ({ ...s, title: e.target.value }))} placeholder={t('score.title')} aria-label={t('score.activity')} />
          {score.pos && <button className="rounded p-1 hover:bg-white/10" onClick={() => setScore((s) => ({ ...s, pos: undefined }))} aria-label={t('score.dock')} title={t('score.dock')}><PanelBottomClose size={15} /></button>}
          <button className="rounded p-1 hover:bg-white/10" onClick={() => setScore((s) => ({ ...s, collapsed: !s.collapsed }))} aria-label={score.collapsed ? t('packs.expand') : t('packs.collapse')}>{score.collapsed ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</button>
          <button className="rounded p-1 hover:bg-white/10" onClick={() => setScore((s) => ({ ...s, open: false }))} aria-label={t('common.close')} title={t('score.hide')}><X size={16} /></button>
        </div>
        {!score.collapsed && (
          <>
            <div className="grid grid-cols-2 border-b border-parchment-300 bg-parchment-100 text-xs font-semibold" role="tablist">
              {(['scores', 'classes'] as const).map((k) => (
                <button key={k} role="tab" aria-selected={tab === k} onClick={() => setScore((s) => ({ ...s, tab: k }))}
                  className={`flex items-center justify-center gap-1.5 py-2 ${tab === k ? 'border-b-2 border-bronze bg-parchment-50 text-bronze-dark' : 'text-navy-500 hover:text-navy'}`}>
                  {k === 'scores' ? <Trophy size={13} /> : <GraduationCap size={14} />}{t(`score.tab.${k}`)}
                  {k === 'scores' && entries.length > 0 && <span className="tnum rounded-full bg-parchment-200 px-1.5">{entries.length}</span>}
                </button>
              ))}
            </div>
            <div className="scrollbar-thin max-h-[min(60vh,32rem)] overflow-y-auto p-3">
              {tab === 'scores' ? (
                <>
                  {entries.length === 0 && <p className="mb-2 text-xs text-navy-500">{t('score.emptyHint')}</p>}
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    <button className="chip hover:border-bronze" onClick={() => add([t('games.truefalse.teamA'), t('games.truefalse.teamB')])}><Shield size={12} />{t('games.truefalse.teamA')} — {t('games.truefalse.teamB')}</button>
                    {lastDraw && <button className="chip hover:border-bronze" onClick={() => add(lastDraw.names)} title={lastDraw.names.join(', ')}><Users size={12} />{t('score.lastDraw')}</button>}
                    <button className="chip hover:border-bronze" onClick={() => setScore((s) => ({ ...s, tab: 'classes' }))}><GraduationCap size={12} />{t('score.fromClass')}</button>
                  </div>
                  <form className="mb-3 flex gap-1.5" onSubmit={(e) => { e.preventDefault(); add([name]); setName(''); }}>
                    <input className="input !py-1.5" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('score.addPlaceholder')} aria-label={t('score.addPlaceholder')} />
                    <button className="btn-outline !px-2.5 !py-1.5" aria-label={t('common.add')}><UserPlus size={15} /></button>
                  </form>
                  <ol className="space-y-1.5">
                    {entries.map((e) => (
                      <ScoreRow key={e.id} name={e.name} group={e.group} score={e.score} leader={e.score === top && top > 0}
                        onName={(v) => update((list) => list.map((x) => (x.id === e.id ? { ...x, name: v } : x)))}
                        onPoints={(d) => bump(e.id, d)} onRemove={() => update((list) => list.filter((x) => x.id !== e.id))} />
                    ))}
                  </ol>
                </>
              ) : (
                <ClassPicker entries={entries} onAward={award} />
              )}
            </div>
            {entries.length > 0 && (
              <div className="flex items-center gap-2 border-t border-parchment-300 bg-parchment-50 px-3 py-2">
                <button className="btn-ghost !px-2 !py-1.5 text-xs" onClick={() => update((list) => list.map((e) => ({ ...e, score: 0 })))}><RotateCcw size={14} />{t('score.reset')}</button>
                <button className="btn-gold ml-auto !py-1.5" onClick={() => { setSummary(true); sfx.fanfare(); }}><Flag size={15} />{t('score.finish')}</button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );

  const leader = entries.length ? entries.reduce((a, b) => (b.score > a.score ? b : a)) : null;
  const pill = (
    <button type="button" data-score-keep onClick={restore} aria-label={t('score.show')} title={t('score.show')}
      className="print-hide fixed bottom-3 right-3 z-[66] flex max-w-[calc(100vw-1.5rem)] animate-slide-up items-center gap-2 rounded-full border border-bronze/50 bg-navy py-2 pl-3 pr-2 text-sm font-semibold text-parchment shadow-lift transition hover:-translate-y-0.5 hover:bg-navy-900">
      <Trophy size={17} className="shrink-0 text-bronze-light" />
      <span className="max-w-[10rem] truncate">{score.title || t('score.title')}</span>
      {leader && top > 0 && <span className="tnum flex max-w-[9rem] items-center gap-1 truncate rounded-full bg-white/10 px-2 py-0.5 text-xs"><Crown size={12} className="shrink-0 text-bronze-light" /><span className="truncate">{leader.name}</span> {leader.score}</span>}
      <ChevronUp size={16} className="shrink-0 text-bronze-light" />
    </button>
  );

  return (
    <>
      {createPortal(min ? pill : panel, root)}
      {summary && <Summary onClose={() => setSummary(false)} />}
    </>
  );
}

/** One score line: name, −1 / +1 / +5 and a custom ± amount. */
function ScoreRow({ name, group, score, leader, onName, onPoints, onRemove, readOnlyName = false }: {
  name: string; group?: string; score: number; leader: boolean; onName?: (v: string) => void; onPoints: (d: number) => void; onRemove?: () => void; readOnlyName?: boolean;
}) {
  const { t } = useI18n();
  const [custom, setCustom] = useState('');
  const apply = () => { const n = parseInt(custom, 10); if (!Number.isNaN(n)) onPoints(n); setCustom(''); };
  return (
    <li className={`rounded-lg border px-2 py-1.5 ${leader ? 'border-bronze/60 bg-bronze-pale' : 'border-parchment-300 bg-parchment-50'}`}>
      <div className="flex items-center gap-1.5">
        {leader ? <Crown size={14} className="shrink-0 text-bronze" /> : <span className="w-3.5 shrink-0" />}
        <span className="min-w-0 flex-1">
          {readOnlyName || !onName ? <span className="block truncate text-sm font-semibold text-navy">{name}</span>
            : <input className="w-full truncate bg-transparent text-sm font-semibold text-navy focus:outline-none" value={name} onChange={(ev) => onName(ev.target.value)} aria-label={t('score.name')} />}
          {group && <span className="block truncate text-[10px] uppercase tracking-wider text-navy-500">{group}</span>}
        </span>
        <span className="tnum w-9 text-center font-crest text-lg font-bold text-navy">{score}</span>
        {onRemove && <button className="grid h-6 w-5 place-items-center rounded text-navy-300 hover:text-red-600" onClick={onRemove} aria-label={`${t('common.delete')}: ${name}`}><Trash2 size={13} /></button>}
      </div>
      <div className="mt-1 flex items-center gap-1 pl-5">
        <button className="grid h-7 w-7 place-items-center rounded-md border border-parchment-300 text-navy-500 hover:bg-parchment-200" onClick={() => onPoints(-1)} aria-label={`−1: ${name}`}><Minus size={13} /></button>
        <button className="grid h-7 w-7 place-items-center rounded-md bg-navy text-parchment hover:bg-navy-900" onClick={() => onPoints(1)} aria-label={`+1: ${name}`}><Plus size={13} /></button>
        <button className="tnum h-7 rounded-md bg-bronze px-1.5 text-xs font-bold text-white hover:bg-bronze-dark" onClick={() => onPoints(5)} aria-label={`+5: ${name}`}>+5</button>
        <input className="tnum ml-auto h-7 w-14 rounded-md border border-parchment-300 bg-white/80 px-1.5 text-center text-xs focus:border-bronze focus:outline-none" inputMode="numeric" value={custom}
          onChange={(e) => setCustom(e.target.value.replace(/[^\d-]/g, ''))} onKeyDown={(e) => e.key === 'Enter' && apply()} placeholder="±" aria-label={`${t('score.custom')}: ${name}`} />
        <button className="h-7 rounded-md border border-parchment-300 px-1.5 text-xs font-semibold text-navy hover:border-bronze disabled:opacity-40" onClick={apply} disabled={!custom || custom === '-'}>{t('score.apply')}</button>
      </div>
    </li>
  );
}

/** Grades → groups → students, awarding points straight from the class roster. */
function ClassPicker({ entries, onAward }: { entries: ScoreEntry[]; onAward: (st: { id: string; name: string }, group: string, d: number) => void }) {
  const { t } = useI18n();
  const { classes, openDraw } = useStore();
  const [grade, setGrade] = useState<Grade | null>(null);
  const [groupId, setGroupId] = useState<string | null>(null);
  const groups = grade ? classes.filter((c) => c.grade === grade) : [];
  const group = groups.find((g) => g.id === groupId) ?? (groups.length === 1 ? groups[0] : undefined);
  const scoreOf = (id: string) => entries.find((e) => e.ref === id)?.score ?? 0;
  const top = Math.max(0, ...entries.map((e) => e.score));

  if (!grade) {
    return (
      <ul className="space-y-1">
        {GRADES.map((g) => {
          const gs = classes.filter((c) => c.grade === g);
          const n = gs.reduce((a, c) => a + c.students.length, 0);
          return (
            <li key={g}>
              <button onClick={() => { setGrade(g); setGroupId(null); }} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-parchment-200">
                <Crest grade={g} size={22} />
                <span className="flex-1 text-sm font-semibold text-navy">{t('grade.label', { n: g })}</span>
                <span className="tnum text-xs text-navy-500">{gs.length ? `${gs.map((c) => c.name).join(', ')} · ${n}` : '—'}</span>
                <ChevronRight size={15} className="text-navy-300" />
              </button>
            </li>
          );
        })}
      </ul>
    );
  }
  return (
    <div>
      <button className="mb-2 flex items-center gap-1 text-xs font-semibold text-bronze-dark hover:underline" onClick={() => (group && groups.length > 1 ? setGroupId(null) : setGrade(null))}>
        <ChevronLeft size={14} />{group && groups.length > 1 ? t('grade.label', { n: grade }) : t('score.allGrades')}
      </button>
      {groups.length === 0 ? (
        <div className="rounded-lg border border-dashed border-parchment-400 p-4 text-center">
          <p className="text-sm text-navy-500">{t('draw.noClass', { n: grade })}</p>
          <button className="btn-outline mt-2 !py-1.5 text-xs" onClick={() => openDraw(grade)}><UserPlus size={14} />{t('draw.createClass')}</button>
        </div>
      ) : !group ? (
        <ul className="space-y-1">
          {groups.map((g) => (
            <li key={g.id}>
              <button onClick={() => setGroupId(g.id)} className="flex w-full items-center gap-2 rounded-lg border border-parchment-300 bg-parchment-50 px-3 py-2 text-left hover:border-bronze">
                <Users size={15} className="text-bronze" /><span className="flex-1 font-semibold text-navy">{g.name}</span>
                <span className="tnum text-xs text-navy-500">{t('draw.studentsCount', { n: g.students.length })}</span><ChevronRight size={15} className="text-navy-300" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-navy"><Crest grade={grade} size={20} />{group.name}<span className="tnum text-xs font-normal text-navy-500">· {t('draw.studentsCount', { n: group.students.length })}</span></p>
          {group.students.length === 0 ? <p className="text-sm text-navy-500">{t('draw.emptyClass', { name: group.name })}</p> : (
            <ol className="space-y-1.5">
              {group.students.map((st) => <ScoreRow key={st.id} name={st.name} score={scoreOf(st.id)} leader={scoreOf(st.id) === top && top > 0} readOnlyName onPoints={(d) => onAward(st, group.name, d)} />)}
            </ol>
          )}
        </>
      )}
    </div>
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
