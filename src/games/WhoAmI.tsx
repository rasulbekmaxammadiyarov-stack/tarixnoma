import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { HelpCircle, KeyRound, ListChecks, Lock, PenLine, Search } from 'lucide-react';
import type { L, PersonItem } from '@/data/types';
import { useI18n } from '@/i18n';
import { normalize } from '@/data/resources';
import { shuffle } from '@/lib/export';
import { sfx } from '@/lib/sound';
import GameHud from './GameHud';
import type { GameMeta } from '@/data/gameMeta';
import { useArena } from './arena';
import { Final } from './ChoiceGame';

/** points by number of opened facts: meta.points, then −10 per extra fact (min 10) */
const ptsFor = (max: number, opened: number) => Math.max(10, max - (opened - 1) * 10);

/** Options: the answer plus distractors (topped up from other persons if needed). */
function optionsFor(p: PersonItem, all: PersonItem[]): L[] {
  const pool = [...p.distractors, ...all.map((x) => x.answer)].filter((x, i, arr) => x.uz.trim() && x.uz !== p.answer.uz && arr.findIndex((y) => y.uz === x.uz) === i);
  return shuffle([p.answer, ...shuffle(pool).slice(0, 3)]);
}

export default function WhoAmI({ persons, meta }: { persons: PersonItem[]; meta: GameMeta }) {
  const { t, tr } = useI18n();
  const arena = useArena();
  const hints = meta.kind === 'threehints';
  const [round, setRound] = useState(0);
  const rounds = useMemo(() => shuffle(persons.filter((p) => p.facts.length)).map((p) => ({ p, options: optionsFor(p, persons) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [persons, round]);
  const [mode, setMode] = useState<'options' | 'text'>('options');
  const [i, setI] = useState(0);
  const [opened, setOpened] = useState(1);
  const [result, setResult] = useState<null | { ok: boolean; pts: number; picked?: string }>(null);
  const [typed, setTyped] = useState('');
  const [miss, setMiss] = useState(false);
  const [score, setScore] = useState(0);
  const [cur, setCur] = useState(rounds);
  if (cur !== rounds) { setCur(rounds); setI(0); setOpened(1); setResult(null); setScore(0); setTyped(''); }

  const restart = () => setRound((r) => r + 1);
  const done = i >= rounds.length;
  // new person → question timer; time up → open the next fact (or reveal on the last one)
  useEffect(() => { if (!done) arena.newQuestion(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [i]);
  const seen = useRef(arena.expiredCount);
  const onExpire = useRef(() => {});
  useEffect(() => { if (arena.expiredCount !== seen.current) { seen.current = arena.expiredCount; onExpire.current(); } }, [arena.expiredCount]);
  if (done) return <Final onRestart={restart} />;
  const { p, options } = rounds[i];
  const facts = p.facts.slice(0, 4);
  const pts = ptsFor(meta.points, Math.min(opened, facts.length));
  onExpire.current = () => {
    if (result) return;
    if (opened < facts.length) { setOpened((o) => o + 1); arena.newQuestion(); } else finish(false);
  };

  const finish = (ok: boolean, picked?: string) => {
    setResult({ ok, pts: ok ? pts : 0, picked });
    setOpened(facts.length);
    if (ok) { setScore((s) => s + pts); sfx.correct(); } else sfx.wrong();
    arena.answered(ok, pts);
  };
  const accepted = [p.answer.uz, p.answer.kaa].map(normalize);
  const submitText = (e: FormEvent) => {
    e.preventDefault();
    const v = normalize(typed.trim());
    if (!v) return;
    // accept the full name or a distinctive part of it (e.g. "Temur" for "Amir Temur")
    const ok = accepted.some((a) => a === v || (v.length >= 4 && (a.includes(v) || v.includes(a))));
    if (ok) finish(true);
    else if (opened < facts.length) { setOpened((o) => o + 1); setMiss(true); sfx.wrong(); setTimeout(() => setMiss(false), 400); setTyped(''); }
    else finish(false);
  };

  return (
    <div>
      <GameHud onRestart={restart} stats={[{ label: t('quiz.question'), value: `${i + 1}/${rounds.length}` }, { label: t('common.score'), value: score }, { label: t('games.whoami.now'), value: result ? '—' : pts }]}>
        <div className="inline-flex rounded-lg border border-parchment-300 bg-parchment-100 p-0.5">
          {(['options', 'text'] as const).map((m) => (
            <button key={m} onClick={() => setMode(m)} disabled={!!result} className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold ${mode === m ? 'bg-navy text-parchment' : 'text-navy-500'}`}>
              {m === 'options' ? <ListChecks size={14} /> : <PenLine size={14} />}{t(`games.whoami.${m}`)}
            </button>
          ))}
        </div>
      </GameHud>

      <div className="mb-4 flex items-center gap-3 rounded-xl bg-navy px-4 py-3 text-parchment">
        <Search className="shrink-0 text-bronze-light" />
        <p className="font-display text-xl sm:text-2xl" data-question>{hints ? t('arena.whichWord') : t('games.whoami.prompt')}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {facts.map((f, j) => {
          const open = j < opened;
          return (
            <button key={j} disabled={open || !!result} onClick={() => setOpened(j + 1 > opened ? opened + 1 : opened)}
              className={`relative min-h-[96px] rounded-xl border-2 p-4 text-left transition ${open ? 'frame border-bronze/40 animate-pop' : 'border-dashed border-bronze/50 bg-navy/90 text-parchment hover:bg-navy'}`}>
              <span className={`absolute right-3 top-2 font-crest text-xs font-bold ${open ? 'text-bronze' : 'text-bronze-light'}`}>{hints ? t('arena.hint') : t('games.whoami.fact')} {j + 1} · {ptsFor(meta.points, j + 1)}</span>
              {open ? <p className="mt-3 text-[15px] leading-snug text-ink sm:text-lg">{tr(f)}</p> : (
                <span className="mt-4 flex items-center gap-2 text-sm text-parchment/80">
                  <Lock size={18} className="text-bronze-light" />
                  {j === opened ? `${t('games.whoami.openNext')} (−10)` : t('games.whoami.locked')}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-5">
        {result ? (
          <div className={`flex flex-wrap items-center gap-3 rounded-xl border-2 px-4 py-3 animate-pop ${result.ok ? 'border-emerald-600 bg-emerald-50' : 'border-red-400 bg-red-50'}`}>
            <KeyRound className={result.ok ? 'text-emerald-700' : 'text-red-600'} />
            <p className="flex-1">
              <span className={`font-semibold ${result.ok ? 'text-emerald-800' : 'text-red-700'}`}>{result.ok ? `${t('common.correct')} +${result.pts}` : t('common.wrong')}</span>
              <span className="ml-2 font-display text-xl text-navy">{t('games.whoami.itWas')}: {tr(p.answer)}</span>
            </p>
            <button className="btn-primary" onClick={() => { setI(i + 1); setOpened(1); setResult(null); setTyped(''); }}>{t('common.next')}</button>
          </div>
        ) : mode === 'options' ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {options.map((o) => (
              <button key={o.uz} data-option onClick={() => finish(o.uz === p.answer.uz, o.uz)} className="rounded-xl border-2 border-parchment-300 bg-parchment-50 px-4 py-3 text-left font-semibold text-navy transition hover:border-bronze">
                {tr(o)}
              </button>
            ))}
          </div>
        ) : (
          <form onSubmit={submitText} className={`flex gap-2 ${miss ? 'animate-shake' : ''}`}>
            <input className="input !py-3 !text-lg" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={hints ? t('arena.typeWord') : t('games.whoami.typeHere')} aria-label={t('games.whoami.typeHere')} autoFocus />
            <button className="btn-gold shrink-0">{t('common.check')}</button>
            <button type="button" className="btn-outline shrink-0" onClick={() => finish(false)} title={t('quiz.reveal')}><HelpCircle size={16} /></button>
          </form>
        )}
      </div>
    </div>
  );
}
