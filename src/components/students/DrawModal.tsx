import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Archive, ArchiveRestore, BookOpenCheck, Combine, Dices, Eraser, History, Replace, Save, Trophy, Gamepad2, ListChecks, Pencil, Plus, RotateCcw, Sparkles, Trash2, UserCheck, UserPlus, Users, UsersRound, X } from 'lucide-react';
import { useI18n } from '@/i18n';
import { useStore } from '@/context/store';
import { useDialog } from '@/context/dialog';
import { GRADES, type ClassGroup, type Grade, type Student } from '@/data/types';
import { sfx } from '@/lib/sound';
import Modal from '../Modal';
import SoundToggle from '../SoundToggle';
import Wheel, { type WheelHandle } from './Wheel';
import Confetti from './Confetti';

type Purpose = 'board' | 'test' | 'game';
const LAST_KEY = 'tarixnoma.draw.last';
const SAMPLE = [
  'Azizbek', 'Madina', 'Jasur', 'Dilnoza', 'Sardor', 'Gulshat', 'Ernazar', 'Aysuliw', 'Bekzod', 'Nilufar',
  'Timur', 'Malika', 'Doniyor', 'Shahnoza', 'Azamat', 'Zarina', 'Ulug‘bek', 'Feruza', 'Dauletbay', 'Saodat',
];
const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const readLast = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(LAST_KEY) ?? '{}'); } catch { return {}; } };

export default function DrawModal() {
  const { draw, closeDraw, classes, saveClass } = useStore();
  const { t } = useI18n();
  const [tab, setTab] = useState<'draw' | 'roster'>('draw');
  const [grade, setGrade] = useState<Grade>(draw?.grade ?? 7);
  const gradeClasses = classes.filter((c) => c.grade === grade);
  const [classId, setClassId] = useState<string>(() => readLast()[String(draw?.grade ?? 7)] ?? '');
  const current = gradeClasses.find((c) => c.id === classId) ?? gradeClasses[0];

  useEffect(() => {
    if (!current) return;
    try { localStorage.setItem(LAST_KEY, JSON.stringify({ ...readLast(), [String(grade)]: current.id })); } catch { /* ignore */ }
  }, [current, grade]);

  const createClass = (withSample: boolean) => {
    const letters = 'ABCDEFGH';
    const name = `${grade}-${letters[gradeClasses.length] ?? gradeClasses.length + 1}`;
    const c: ClassGroup = { id: uid(), name, grade, students: withSample ? SAMPLE.map((n) => ({ id: uid(), name: n })) : [], called: [] };
    saveClass(c); setClassId(c.id);
    return c;
  };
  const fillSample = () => {
    if (!current) { createClass(true); return; }
    const have = new Set(current.students.map((s) => s.name));
    saveClass({ ...current, students: [...current.students, ...SAMPLE.filter((n) => !have.has(n)).map((n) => ({ id: uid(), name: n }))] });
  };

  // render inside the full-screen element (classroom mode / full-screen game) so it stays visible
  const container = (document.fullscreenElement as HTMLElement | null) ?? document.body;
  return createPortal(
    <Modal z="z-[70]" size="xl" allowFullscreen onClose={closeDraw}
      title={<span className="flex items-center gap-2"><Dices size={22} className="text-bronze" />{t('draw.title')}</span>}
      subtitle={t('draw.subtitle')}
      actions={<SoundToggle />}>
      <div className="border-b border-parchment-300 bg-parchment-100/80 px-4 py-2.5 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-parchment-300 bg-parchment-50 p-1" role="tablist">
            {([['draw', Dices], ['roster', Users]] as const).map(([id, I]) => (
              <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold ${tab === id ? 'bg-navy text-parchment shadow' : 'text-navy-500 hover:text-navy'}`}>
                <I size={16} />{t(`draw.tab.${id}`)}
              </button>
            ))}
          </div>
          <div className="no-scrollbar flex gap-1 overflow-x-auto">
            {GRADES.map((g) => (
              <button key={g} onClick={() => { setGrade(g); setClassId(readLast()[String(g)] ?? ''); }}
                className={`shrink-0 rounded-lg px-2.5 py-1 font-crest text-sm font-bold ${grade === g ? 'bg-bronze text-white' : 'text-navy-500 hover:bg-parchment-200'}`}>
                {g}
              </button>
            ))}
          </div>
          {gradeClasses.length > 0 && (
            <select className="input !w-auto !py-1.5" value={current?.id} onChange={(e) => setClassId(e.target.value)} aria-label={t('draw.group')}>
              {gradeClasses.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.students.length})</option>)}
            </select>
          )}
        </div>
      </div>
      <div className="p-4 sm:p-6">
        {!current ? (
          <div className="frame mx-auto max-w-lg p-8 text-center">
            <UsersRound size={44} className="mx-auto text-bronze" />
            <p className="mt-3 font-display text-xl text-navy">{t('draw.noClass', { n: grade })}</p>
            <p className="mt-1 text-sm text-navy-500">{t('draw.noClassHint')}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button className="btn-gold" onClick={() => { createClass(false); setTab('roster'); }}><UserPlus size={16} />{t('draw.createClass')}</button>
              <button className="btn-outline" onClick={() => createClass(true)}><Sparkles size={16} />{t('draw.fillSample')}</button>
            </div>
          </div>
        ) : tab === 'draw' ? (
          <DrawPanel key={current.id} group={current} onEditRoster={() => setTab('roster')} onFillSample={fillSample} />
        ) : (
          <RosterPanel key={current.id} group={current} onNewClass={() => createClass(false)} onFillSample={fillSample} />
        )}
      </div>
    </Modal>,
    container,
  );
}

/* ───────────────────────── draw ───────────────────────── */
function DrawPanel({ group, onEditRoster, onFillSample }: { group: ClassGroup; onEditRoster: () => void; onFillSample: () => void }) {
  const { t } = useI18n();
  const { saveClass, openScore } = useStore();
  const [purpose, setPurpose] = useState<Purpose>('board');
  const [count, setCount] = useState<1 | 2>(1);
  const [noRepeat, setNoRepeat] = useState(true);
  const [spinning, setSpinning] = useState(false);
  const [winners, setWinners] = useState<Student[] | null>(null);
  const [burst, setBurst] = useState(0);
  const wheel = useRef<WheelHandle>(null);

  const calledSet = new Set(group.called);
  const eligible = useMemo(() => group.students.filter((s) => s.name.trim() && (!noRepeat || !calledSet.has(s.id))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [group, noRepeat]);
  const [wheelList, setWheelList] = useState<Student[]>(eligible);
  // keep the wheel stable while spinning / showing a result
  useEffect(() => { if (!spinning && !winners) setWheelList(eligible); }, [eligible, spinning, winners]);

  const spin = async () => {
    if (spinning) return;
    const pool = [...eligible];
    if (pool.length === 0) return;
    setWinners(null); setSpinning(true); setWheelList(pool);
    const picked: Student[] = [];
    const k = Math.min(count, pool.length);
    for (let j = 0; j < k; j++) {
      const candidates = pool.filter((s) => !picked.includes(s));
      const w = candidates[Math.floor(Math.random() * candidates.length)];
      await wheel.current?.spin(pool.indexOf(w));
      picked.push(w);
      sfx.tick();
    }
    setSpinning(false);
    setWinners(picked);
    setBurst((b) => b + 1);
    sfx.fanfare();
    const record = { at: Date.now(), names: picked.map((p) => p.name), purpose };
    saveClass({
      ...group,
      called: noRepeat ? [...new Set([...group.called, ...picked.map((p) => p.id)])] : group.called,
      history: [record, ...(group.history ?? [])].slice(0, 30),
    });
  };

  const resetRound = () => { saveClass({ ...group, called: [] }); setWinners(null); };
  const purposes: { id: Purpose; icon: typeof BookOpenCheck }[] = [
    { id: 'board', icon: BookOpenCheck }, { id: 'test', icon: ListChecks }, { id: 'game', icon: Gamepad2 },
  ];

  if (group.students.length === 0) {
    return (
      <div className="frame mx-auto max-w-lg p-8 text-center">
        <Users size={40} className="mx-auto text-bronze" />
        <p className="mt-3 font-display text-xl text-navy">{t('draw.emptyClass', { name: group.name })}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <button className="btn-gold" onClick={onEditRoster}><UserPlus size={16} />{t('draw.addStudents')}</button>
          <button className="btn-outline" onClick={onFillSample}><Sparkles size={16} />{t('draw.fillSample')}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="relative">
        <Wheel ref={wheel} students={wheelList} />
        {winners && (
          <div className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-2xl bg-navy-900/80 backdrop-blur-[2px]" role="status" aria-live="assertive">
            <Confetti key={burst} />
            <div className="relative mx-4 w-full max-w-md text-center">
              <div className="frame px-6 py-8">
                <p className="kicker">{t(`draw.result.${purpose}`)}</p>
                <div className="meander mx-auto my-3 w-32 opacity-60" />
                {winners.map((w, i) => (
                  <div key={w.id}>
                    {i > 0 && <p className="my-1 font-crest text-2xl font-bold text-bronze">VS</p>}
                    <p className="animate-name font-display text-4xl font-bold uppercase leading-tight text-navy sm:text-5xl" style={{ animationDelay: `${i * 0.25}s` }}>{w.name}</p>
                  </div>
                ))}
                <div className="mt-6 flex flex-wrap justify-center gap-2">
                  <button className="btn-gold" onClick={spin} disabled={eligible.length === 0}><Dices size={16} />{t('draw.again')}</button>
                  <button data-score-opener className="btn-outline" onClick={() => { openScore(winners.map((w) => w.name)); setWinners(null); }}><Trophy size={16} />{t('score.addWinners')}</button>
                  <button className="btn-ghost" onClick={() => setWinners(null)}><X size={16} />{t('common.close')}</button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-4">
        <div>
          <span className="label">{t('draw.purpose')}</span>
          <div className="grid gap-1.5">
            {purposes.map(({ id, icon: I }) => (
              <button key={id} onClick={() => { setPurpose(id); setCount(id === 'game' ? 2 : 1); }} aria-pressed={purpose === id}
                className={`flex items-center gap-2 rounded-lg border-2 px-3 py-2 text-left text-sm font-semibold transition ${purpose === id ? 'border-bronze bg-bronze-pale text-bronze-dark' : 'border-parchment-300 bg-parchment-50 text-navy-700 hover:border-bronze/50'}`}>
                <I size={18} />{t(`draw.purposes.${id}`)}
              </button>
            ))}
          </div>
        </div>
        <div>
          <span className="label">{t('draw.howMany')}</span>
          <div className="inline-flex rounded-lg border border-parchment-300 bg-parchment-100 p-0.5">
            {([1, 2] as const).map((n) => (
              <button key={n} onClick={() => setCount(n)} aria-pressed={count === n}
                className={`rounded-md px-3 py-1.5 text-sm font-semibold ${count === n ? 'bg-navy text-parchment' : 'text-navy-500'}`}>
                {n === 1 ? t('draw.one') : t('draw.two')}
              </button>
            ))}
          </div>
        </div>
        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-parchment-300 bg-parchment-50 p-3">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-bronze" checked={noRepeat} onChange={(e) => setNoRepeat(e.target.checked)} />
          <span>
            <span className="block text-sm font-semibold text-navy">{t('draw.noRepeat')}</span>
            <span className="block text-xs text-navy-500">{t('draw.noRepeatHint')}</span>
          </span>
        </label>

        <button className="btn-gold w-full !py-4 !text-lg" onClick={spin} disabled={spinning || eligible.length === 0}>
          <Dices size={22} className={spinning ? 'animate-spin' : ''} />{spinning ? t('draw.spinning') : t('draw.spin')}
        </button>

        <div className="rounded-lg border border-parchment-300 bg-parchment-50 p-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-navy"><UserCheck size={15} className="mr-1 inline text-bronze" />{t('draw.called')}: {group.called.filter((id) => group.students.some((s) => s.id === id)).length} / {group.students.length}</span>
            <button className="btn-ghost !px-2 !py-1 text-xs" onClick={resetRound} disabled={group.called.length === 0}><RotateCcw size={14} />{t('draw.resetRound')}</button>
          </div>
          {noRepeat && eligible.length === 0 && <p className="mt-2 rounded-md bg-bronze-pale px-2 py-1.5 text-xs font-medium text-bronze-dark">{t('draw.allCalled')}</p>}
          {group.called.length > 0 && (
            <div className="mt-2 flex max-h-28 flex-wrap gap-1 overflow-y-auto">
              {group.students.filter((s) => calledSet.has(s.id)).map((s) => (
                <button key={s.id} className="chip hover:border-red-300 hover:bg-red-50" title={t('draw.unmark')}
                  onClick={() => saveClass({ ...group, called: group.called.filter((x) => x !== s.id) })}>
                  {s.name}<X size={11} />
                </button>
              ))}
            </div>
          )}
        </div>
        {(group.history?.length ?? 0) > 0 && (
          <div className="rounded-lg border border-parchment-300 bg-parchment-50 p-3 text-sm">
            <p className="mb-1.5 flex items-center gap-1.5 font-semibold text-navy"><History size={15} className="text-bronze" />{t('draw.history')}</p>
            <ul className="space-y-1">
              {group.history!.slice(0, 5).map((h) => (
                <li key={h.at} className="flex items-baseline gap-2 text-xs">
                  <span className="tnum shrink-0 text-navy-500">{new Date(h.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  <span className="min-w-0 flex-1 truncate font-medium text-navy">{h.names.join(' · ')}</span>
                  <span className="shrink-0 text-navy-500">{t(`draw.purposes.${h.purpose}`).split(' (')[0]}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <button className="btn-ghost w-full text-sm" onClick={onEditRoster}><Pencil size={15} />{t('draw.editRoster')}</button>
      </div>
    </div>
  );
}

/* ───────────────────────── roster ───────────────────────── */
function RosterPanel({ group, onNewClass, onFillSample }: { group: ClassGroup; onNewClass: () => void; onFillSample: () => void }) {
  const { t } = useI18n();
  const { saveClass, deleteClass, archiveRoster } = useStore();
  const { confirm, toast } = useDialog();
  const [bulk, setBulk] = useState('');
  const [name, setName] = useState(group.name);
  const [snapLabel, setSnapLabel] = useState('');

  const clearAll = async () => {
    if (!group.students.length) return;
    if (!(await confirm({ title: t('roster.clearTitle'), message: t('roster.clearText', { name: group.name, n: group.students.length }), hint: t('roster.clearHint'), confirmLabel: t('roster.clearAll'), danger: true }))) return;
    archiveRoster(group, 'beforeClear');
    saveClass({ ...group, students: [], called: [] });
    toast(t('roster.cleared'));
  };
  const saveSnapshot = () => {
    const snap = archiveRoster(group, 'manual', snapLabel || `${group.name} · ${new Date().toLocaleDateString()}`);
    if (snap) { setSnapLabel(''); toast(t('roster.snapSaved', { n: snap.students.length })); } else toast(t('roster.snapEmpty'), 'error');
  };

  const addBulk = () => {
    const names = bulk.split(/\r?\n/).map((x) => x.replace(/^\s*\d+[.)]\s*/, '').trim()).filter(Boolean);
    if (!names.length) return;
    saveClass({ ...group, students: [...group.students, ...names.map((n) => ({ id: uid(), name: n }))] });
    setBulk('');
    toast(t('draw.added', { n: names.length }));
  };
  const setStudent = (id: string, v: string) => saveClass({ ...group, students: group.students.map((s) => (s.id === id ? { ...s, name: v } : s)) });
  const removeStudent = (id: string) => saveClass({ ...group, students: group.students.filter((s) => s.id !== id), called: group.called.filter((x) => x !== id) });

  return (
    <div className="space-y-6">
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-4">
        <div className="flex flex-wrap items-end gap-2">
          <label className="block min-w-[160px] flex-1">
            <span className="label">{t('draw.groupName')}</span>
            <input className="input font-display !text-lg" value={name} onChange={(e) => setName(e.target.value)}
              onBlur={() => name.trim() && name !== group.name && saveClass({ ...group, name: name.trim() })} />
          </label>
          <button className="btn-outline" onClick={onNewClass}><Plus size={16} />{t('draw.newGroup')}</button>
          <button className="btn-ghost text-red-800 hover:!bg-red-50" title={t('draw.deleteGroup')} aria-label={t('draw.deleteGroup')}
            onClick={async () => { if (await confirm({ title: t('draw.deleteGroup'), message: t('draw.deleteGroupText', { name: group.name }), confirmLabel: t('common.delete'), danger: true })) { archiveRoster(group, 'beforeClear'); deleteClass(group.id); } }}>
            <Trash2 size={16} />
          </button>
        </div>
        <div>
          <span className="label">{t('draw.bulk')}</span>
          <textarea className="input min-h-[180px] leading-relaxed" value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={'Azizbek Karimov\nMadina Yusupova\nErnazar Tájimuratov'} />
          <div className="mt-2 flex flex-wrap gap-2">
            <button className="btn-gold" onClick={addBulk} disabled={!bulk.trim()}><UserPlus size={16} />{t('draw.addStudents')}</button>
            <button className="btn-outline" onClick={onFillSample}><Sparkles size={16} />{t('draw.fillSample')}</button>
          </div>
          <p className="mt-2 text-xs text-navy-500">{t('draw.storedHint')}</p>
        </div>
        <div className="rounded-xl border border-dashed border-bronze/40 p-3">
          <span className="label flex items-center gap-1.5"><Archive size={13} />{t('roster.saveSnapshot')}</span>
          <div className="flex gap-2">
            <input className="input" value={snapLabel} onChange={(e) => setSnapLabel(e.target.value)} placeholder={`${group.name} · ${new Date().toLocaleDateString()}`} aria-label={t('roster.snapName')}
              onKeyDown={(e) => e.key === 'Enter' && saveSnapshot()} />
            <button className="btn-outline shrink-0" onClick={saveSnapshot} disabled={!group.students.length}><Save size={15} />{t('common.save')}</button>
          </div>
        </div>
      </div>
      <div>
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="label !mb-0">{t('draw.students')} <span className="tnum ml-1 rounded-full bg-parchment-200 px-1.5 text-navy-500">{group.students.length}</span></span>
          <button className="btn-ghost !px-2 !py-1 text-xs text-red-800 hover:!bg-red-50 disabled:opacity-40" onClick={clearAll} disabled={!group.students.length}><Eraser size={14} />{t('roster.clearAll')}</button>
        </div>
        {group.students.length === 0 ? <p className="rounded-lg border border-dashed border-parchment-400 p-6 text-center text-sm text-navy-300">{t('editor.empty')}</p> : (
          <ol className="scrollbar-thin max-h-[52vh] space-y-1.5 overflow-y-auto pr-1">
            {group.students.map((s, i) => (
              <li key={s.id} className="flex items-center gap-2 rounded-lg border border-parchment-300 bg-parchment-50 px-2 py-1.5">
                <span className="w-6 shrink-0 text-right font-crest text-xs font-bold text-navy-500">{i + 1}</span>
                <input className="min-w-0 flex-1 rounded border border-transparent bg-transparent px-2 py-1 text-sm focus:border-bronze focus:bg-white focus:outline-none" value={s.name}
                  onChange={(e) => setStudent(s.id, e.target.value)} aria-label={`${t('draw.students')} ${i + 1}`} />
                {group.called.includes(s.id) && <span className="chip shrink-0 border-emerald-300 bg-emerald-50 text-emerald-800">{t('draw.calledOne')}</span>}
                <button className="rounded p-1.5 text-navy-500 hover:bg-red-50 hover:text-red-600" onClick={() => removeStudent(s.id)} title={t('common.delete')} aria-label={`${t('common.delete')}: ${s.name}`}><Trash2 size={15} /></button>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
    <ArchivePanel group={group} />
    </div>
  );
}

/** Saved rosters: view, restore (merge or replace) and delete snapshots. */
function ArchivePanel({ group }: { group: ClassGroup }) {
  const { t } = useI18n();
  const { rosterArchive, deleteSnapshot, saveClass, archiveRoster } = useStore();
  const { confirm, toast } = useDialog();
  const [all, setAll] = useState(false);
  const list = all ? rosterArchive : rosterArchive.filter((a) => a.grade === group.grade);

  const restore = async (snapId: string, mode: 'merge' | 'replace') => {
    const snap = rosterArchive.find((a) => a.id === snapId);
    if (!snap) return;
    if (mode === 'replace') {
      if (group.students.length && !(await confirm({ title: t('roster.replaceTitle'), message: t('roster.replaceText', { name: group.name, label: snap.label }), hint: t('roster.replaceHint'), confirmLabel: t('roster.replace') }))) return;
      archiveRoster(group, 'beforeReplace');
      saveClass({ ...group, students: snap.students.map((n) => ({ id: uid(), name: n })), called: [] });
      toast(t('roster.restoredReplace', { n: snap.students.length }));
    } else {
      const have = new Set(group.students.map((s) => s.name.trim().toLowerCase()));
      const add = snap.students.filter((n) => !have.has(n.trim().toLowerCase()));
      saveClass({ ...group, students: [...group.students, ...add.map((n) => ({ id: uid(), name: n }))] });
      toast(t('roster.restoredMerge', { n: add.length }));
    }
  };

  return (
    <section className="rounded-xl border border-parchment-300 bg-parchment-100/60 p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h3 className="mr-auto flex items-center gap-2 font-display text-lg font-semibold text-navy"><Archive size={18} className="text-bronze" />{t('roster.archive')}
          <span className="tnum rounded-full bg-parchment-200 px-1.5 font-sans text-xs text-navy-500">{list.length}</span></h3>
        <label className="flex items-center gap-1.5 text-xs text-navy-500"><input type="checkbox" className="accent-bronze" checked={all} onChange={(e) => setAll(e.target.checked)} />{t('roster.showAll')}</label>
      </div>
      {list.length === 0 ? <p className="text-sm text-navy-500">{t('roster.archiveEmpty')}</p> : (
        <ul className="scrollbar-thin grid max-h-[40vh] gap-2 overflow-y-auto pr-1 md:grid-cols-2">
          {list.map((a) => (
            <li key={a.id} className="rounded-lg border border-parchment-300 bg-parchment-50 p-3">
              <div className="flex items-start gap-2">
                <ArchiveRestore size={16} className="mt-0.5 shrink-0 text-bronze" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-navy" title={a.label}>{a.label}</p>
                  <p className="tnum text-xs text-navy-500">{t('grade.label', { n: a.grade })} · {a.groupName} · {t('draw.studentsCount', { n: a.students.length })} · {new Date(a.savedAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</p>
                  <span className={`mt-1 inline-block rounded px-1.5 text-[10px] font-semibold uppercase tracking-wider ${a.reason === 'manual' ? 'bg-navy-50 text-navy-700' : 'bg-amber-100 text-amber-900'}`}>{t(`roster.reason.${a.reason}`)}</span>
                </div>
              </div>
              <p className="mt-2 line-clamp-2 text-xs text-navy-500">{a.students.join(', ')}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button className="btn-outline !px-2 !py-1 text-xs" onClick={() => restore(a.id, 'merge')} title={t('roster.mergeHint')}><Combine size={13} />{t('roster.merge')}</button>
                <button className="btn-outline !px-2 !py-1 text-xs" onClick={() => restore(a.id, 'replace')} title={t('roster.replaceHint')}><Replace size={13} />{t('roster.replace')}</button>
                <button className="ml-auto rounded p-1.5 text-navy-300 hover:bg-red-50 hover:text-red-600" title={t('common.delete')} aria-label={`${t('common.delete')}: ${a.label}`}
                  onClick={async () => { if (await confirm({ title: t('roster.deleteSnap'), message: t('roster.deleteSnapText', { label: a.label }), confirmLabel: t('common.delete'), danger: true })) deleteSnapshot(a.id); }}><Trash2 size={14} /></button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
