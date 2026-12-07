import { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Eye, MonitorPlay, RotateCcw, Trophy, UserCheck, X } from 'lucide-react';
import type { HistEvent, L, MCQ, Resource } from '@/data/types';
import type { Lng } from '@/lib/quizImport';
import { mcqHas, shownText } from '@/lib/quizLang';
import { useI18n } from '@/i18n';
import { shuffle, shuffleStable } from '@/lib/export';
import Modal, { useFullscreen } from '../Modal';
import ResourceActions from '../ResourceActions';
import { EmptyState } from '../ResourceCard';
import OrderList from '@/games/OrderList';
import DrawButton, { ScoreButton } from '../DrawButton';

type Mode = 'menu' | 'self' | 'classroom';
type Step = { kind: 'mcq'; q: MCQ } | { kind: 'chrono'; events: HistEvent[] };
const LETTERS = 'ABCDEF';

/** the test in one language: questions without that language are left out, nothing is mixed */
function oneLang(mcq: MCQ[], lang: Lng): MCQ[] {
  const one = (v: L | undefined): L => { const s = shownText(v, lang); return { uz: s, kaa: s, ru: s }; };
  return mcq.flatMap((q) => {
    if (!mcqHas(q, lang)) return [];
    const kept = q.options.map((o, i) => ({ o, i })).filter(({ o }) => shownText(o, lang));
    const answer = kept.findIndex(({ i }) => i === q.answer);
    if (answer < 0) return [];
    const ex = shownText(q.explain, lang);
    return [{ q: one(q.q), options: kept.map(({ o }) => one(o)), answer, ...(ex ? { explain: one(q.explain) } : {}) }];
  });
}

function useSteps(r: Resource): Step[] {
  const { lang } = useI18n();
  return useMemo(() => {
    const mcq = r.quiz?.mcq ?? [];
    // strictly the site language: questions without a text in it are left out, never shown in another language
    const s: Step[] = oneLang(mcq, lang).map((q) => ({ kind: 'mcq', q }));
    const events = (r.quiz?.chrono ?? []).flatMap((e) => { const x = shownText(e.text, lang); return x ? [{ ...e, text: { uz: x, kaa: x, ru: x } }] : []; });
    if (events.length > 1) s.push({ kind: 'chrono', events });
    return s;
  }, [r, lang]);
}

export default function QuizViewer({ r, onClose }: { r: Resource; onClose: () => void }) {
  const { t, tr } = useI18n();
  const steps = useSteps(r);
  const [mode, setMode] = useState<Mode>('menu');
  const [runKey, setRunKey] = useState(0);

  if (mode === 'classroom') return <Classroom key={runKey} r={r} steps={steps} onExit={() => setMode('menu')} />;

  return (
    <Modal title={tr(r.title)} subtitle={`${t('grade.label', { n: r.grade })} · ${t('common.questionsCount', { n: steps.length })}`} onClose={onClose} actions={<><ScoreButton /><DrawButton grade={r.grade} /><ResourceActions r={r} /></>}>
      <div className="sticky top-0 z-10 flex flex-wrap gap-2 border-b border-parchment-300 bg-parchment-100/95 px-4 py-2.5 backdrop-blur sm:px-6">
        <button className={mode === 'self' ? 'btn-primary' : 'btn-outline'} disabled={!steps.length} onClick={() => { setRunKey((k) => k + 1); setMode('self'); }}><UserCheck size={16} />{t('quiz.selfCheck')}</button>
        <button className="btn-gold" disabled={!steps.length} onClick={() => { setRunKey((k) => k + 1); setMode('classroom'); }}><MonitorPlay size={16} />{t('quiz.classroom')}</button>
      </div>
      <div className="relative" data-protected-media>
        {steps.length === 0 ? <div className="p-6" data-quiz-nolang><EmptyState title={t('topics.noneInLang')} hint={t('topics.noneInLangHint')} /></div>
          : mode === 'menu' ? <Preview steps={steps} /> : <SelfCheck key={runKey} steps={steps} onRestart={() => setRunKey((k) => k + 1)} />}
      </div>
    </Modal>
  );
}

function Preview({ steps }: { steps: Step[] }) {
  const { t, tr } = useI18n();
  return (
    <div className="space-y-3 p-4 sm:p-6">
      <p className="text-sm text-navy-500"><Eye size={14} className="mr-1 inline" />{t('quiz.preview')}</p>
      {steps.map((s, i) => (
        <div key={i} className="card p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-bronze">{t('quiz.question')} {i + 1} · {s.kind === 'mcq' ? t('quiz.mcq') : t('quiz.chrono')}</p>
          {s.kind === 'mcq' ? (
            <>
              <p className="font-medium text-navy">{tr(s.q.q)}</p>
              <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
                {s.q.options.map((o, j) => <li key={j} className="text-navy-700"><b className="text-navy">{LETTERS[j]})</b> {tr(o)}</li>)}
              </ul>
            </>
          ) : (
            <>
              <p className="font-medium text-navy">{t('quiz.order')}</p>
              <ul className="mt-2 space-y-1 text-sm text-navy-700">{shuffleStable(s.events).map((e, j) => <li key={j}>☐ {tr(e.text)}</li>)}</ul>
            </>
          )}
        </div>
      ))}
    </div>
  );
}

function ResultCard({ score, total, onRestart, big = false }: { score: number; total: number; onRestart: () => void; big?: boolean }) {
  const { t } = useI18n();
  const pct = total ? score / total : 0;
  return (
    <div className="flex flex-col items-center py-8 text-center animate-pop">
      <Trophy size={big ? 80 : 56} className={pct >= 0.8 ? 'text-bronze-light' : 'text-navy-300'} />
      <p className={`mt-3 font-display font-semibold ${big ? 'text-5xl' : 'text-3xl'}`}>{pct >= 0.8 ? t('quiz.great') : pct >= 0.5 ? t('quiz.good') : t('quiz.tryAgain')}</p>
      <p className={`mt-2 ${big ? 'text-2xl' : 'text-base'} opacity-80`}>{t('quiz.result', { score, total })}</p>
      <div className={`mt-4 font-crest font-bold text-bronze-light ${big ? 'text-7xl' : 'text-5xl'}`}>{Math.round(pct * 100)}%</div>
      <button className="btn-gold mt-6" onClick={onRestart}><RotateCcw size={16} />{t('common.restart')}</button>
    </div>
  );
}

/** One-question-at-a-time player shared by self-check and classroom mode. */
function usePlayer(steps: Step[]) {
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [orders, setOrders] = useState<Record<number, HistEvent[]>>(() =>
    Object.fromEntries(steps.map((s, i) => [i, s.kind === 'chrono' ? shuffle(s.events) : []])));
  const [checkedChrono, setCheckedChrono] = useState<Record<number, boolean>>({});
  const [done, setDone] = useState(false);

  const isCorrect = (i: number) => {
    const s = steps[i];
    if (s.kind === 'mcq') return answers[i] === s.q.answer;
    const sorted = [...s.events].sort((a, b) => a.year - b.year);
    return orders[i].every((e, j) => e === sorted[j]);
  };
  const score = steps.reduce((acc, _, i) => acc + (isCorrect(i) ? 1 : 0), 0);
  return { idx, setIdx, answers, setAnswers, orders, setOrders, checkedChrono, setCheckedChrono, done, setDone, score, isCorrect };
}

function StepView({ step, i, p, big, revealed }: { step: Step; i: number; p: ReturnType<typeof usePlayer>; big?: boolean; revealed?: boolean }) {
  const { t, tr } = useI18n();
  if (step.kind === 'chrono') {
    return (
      <div>
        <p className={`font-display font-semibold ${big ? 'text-3xl sm:text-4xl' : 'text-xl'} mb-1`}>{t('quiz.order')}</p>
        <p className={`mb-4 opacity-70 ${big ? 'text-lg' : 'text-sm'}`}>{t('quiz.orderHint')}</p>
        <OrderList big={big} items={p.orders[i]} onChange={(n) => p.setOrders((o) => ({ ...o, [i]: n }))} checked={!!p.checkedChrono[i] || !!revealed} />
      </div>
    );
  }
  const chosen = p.answers[i];
  const answered = chosen !== undefined;
  return (
    <div>
      <p className={`font-display font-semibold leading-snug ${big ? 'text-3xl sm:text-5xl' : 'text-xl'} mb-5`}>{tr(step.q.q)}</p>
      <div className={`grid gap-3 ${big ? 'sm:grid-cols-2' : ''}`}>
        {step.q.options.map((o, j) => {
          const show = answered || revealed;
          const correct = j === step.q.answer;
          const state = show && correct ? 'border-emerald-600 bg-emerald-50 text-emerald-900' : answered && chosen === j ? 'border-red-500 bg-red-50 text-red-900 animate-shake' : 'border-parchment-300 bg-parchment-50 text-ink hover:border-bronze';
          return (
            <button key={j} disabled={answered} onClick={() => p.setAnswers((a) => ({ ...a, [i]: j }))}
              className={`flex items-center gap-3 rounded-xl border-2 px-4 text-left transition ${big ? 'py-5 text-xl sm:text-2xl' : 'py-3'} ${state}`}>
              <span className={`grid shrink-0 place-items-center rounded-lg font-crest font-bold ${big ? 'h-11 w-11 text-xl' : 'h-8 w-8'} ${show && correct ? 'bg-emerald-600 text-white' : 'bg-navy text-parchment'}`}>{LETTERS[j]}</span>
              <span className="flex-1">{tr(o)}</span>
              {show && correct && <Check className="shrink-0 text-emerald-600" />}
              {answered && chosen === j && !correct && <X className="shrink-0 text-red-600" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SelfCheck({ steps, onRestart }: { steps: Step[]; onRestart: () => void }) {
  const { t, tr } = useI18n();
  const p = usePlayer(steps);
  if (!steps.length) return null;
  if (p.done) return <ResultCard score={p.score} total={steps.length} onRestart={onRestart} />;
  const step = steps[p.idx];
  const answered = step.kind === 'mcq' ? p.answers[p.idx] !== undefined : !!p.checkedChrono[p.idx];
  const last = p.idx === steps.length - 1;
  return (
    <div className="p-4 sm:p-6">
      <Progress i={p.idx} total={steps.length} />
      <div key={p.idx} className="animate-fade-in"><StepView step={step} i={p.idx} p={p} /></div>
      {answered && <p className={`mt-4 font-semibold ${p.isCorrect(p.idx) ? 'text-emerald-700' : 'text-red-600'}`}>{p.isCorrect(p.idx) ? t('common.correct') : t('common.wrong')}</p>}
      {answered && step.kind === 'mcq' && step.q.explain && tr(step.q.explain) && <p className="mt-2 rounded-lg border-l-4 border-bronze-light bg-bronze-pale px-3 py-2 text-sm text-ink" data-explain>{tr(step.q.explain)}</p>}
      <div className="mt-5 flex justify-end gap-2">
        {step.kind === 'chrono' && !answered && <button className="btn-primary" onClick={() => p.setCheckedChrono((c) => ({ ...c, [p.idx]: true }))}><Check size={16} />{t('common.check')}</button>}
        {answered && (last
          ? <button className="btn-gold" onClick={() => p.setDone(true)}><Trophy size={16} />{t('quiz.finish')}</button>
          : <button className="btn-primary" onClick={() => p.setIdx(p.idx + 1)}>{t('common.next')}<ChevronRight size={16} /></button>)}
      </div>
    </div>
  );
}

function Progress({ i, total, dark }: { i: number; total: number; dark?: boolean }) {
  const { t } = useI18n();
  return (
    <div className="mb-5">
      <div className={`mb-1.5 flex justify-between text-xs font-semibold ${dark ? 'text-parchment/60' : 'text-navy-500'}`}>
        <span>{t('quiz.question')} {i + 1} / {total}</span>
      </div>
      <div className={`h-1.5 overflow-hidden rounded-full ${dark ? 'bg-white/10' : 'bg-parchment-300'}`}>
        <div className="h-full rounded-full bg-bronze-light transition-all" style={{ width: `${((i + 1) / total) * 100}%` }} />
      </div>
    </div>
  );
}

/** Projector-friendly mode: huge type, teacher reveals answers, navigates freely. */
function Classroom({ r, steps, onExit }: { r: Resource; steps: Step[]; onExit: () => void }) {
  const { t, tr } = useI18n();
  const fs = useFullscreen<HTMLDivElement>();
  const p = usePlayer(steps);
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  const step = steps[p.idx];

  return (
    <div ref={fs.ref} className="fixed inset-0 z-[60] flex flex-col bg-navy-900 text-parchment">
      <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3 sm:px-8">
        <MonitorPlay className="text-bronze-light" />
        <div className="min-w-0 flex-1">
          <p className="kicker !text-bronze-light">{t('quiz.classroom')}</p>
          <p className="truncate font-display text-lg">{tr(r.title)}</p>
        </div>
        <span className="hidden font-crest text-lg text-bronze-light sm:inline">{t('common.score')}: {p.score} / {steps.length}</span>
        <ScoreButton dark />
        <DrawButton grade={r.grade} dark />
        <button className="rounded-lg p-2 hover:bg-white/10" onClick={fs.toggle} title={t('common.fullscreen')}>{fs.isFs ? '⤡' : '⤢'}</button>
        <button className="rounded-lg p-2 hover:bg-white/10" onClick={async () => { if (document.fullscreenElement) await document.exitFullscreen(); onExit(); }} aria-label={t('common.close')}><X /></button>
      </div>
      <div className="scrollbar-thin flex-1 overflow-y-auto">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-10">
          {p.done ? (
            <ResultCard big score={p.score} total={steps.length} onRestart={() => { p.setDone(false); p.setIdx(0); p.setAnswers({}); p.setCheckedChrono({}); setRevealed({}); }} />
          ) : (
            <>
              <Progress dark i={p.idx} total={steps.length} />
              <div key={p.idx} className="animate-fade-in"><StepView big step={step} i={p.idx} p={p} revealed={revealed[p.idx]} /></div>
            </>
          )}
        </div>
      </div>
      {!p.done && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-4 py-3 sm:px-8">
          <button className="btn border border-white/20 text-parchment hover:bg-white/10" disabled={p.idx === 0} onClick={() => p.setIdx(p.idx - 1)}><ChevronLeft size={18} />{t('common.prev')}</button>
          <button className="btn-gold" onClick={() => { setRevealed((v) => ({ ...v, [p.idx]: true })); if (step.kind === 'chrono') p.setCheckedChrono((c) => ({ ...c, [p.idx]: true })); }}><Eye size={18} />{t('quiz.reveal')}</button>
          {p.idx < steps.length - 1
            ? <button className="btn bg-parchment text-navy hover:bg-white" onClick={() => p.setIdx(p.idx + 1)}>{t('common.next')}<ChevronRight size={18} /></button>
            : <button className="btn bg-parchment text-navy hover:bg-white" onClick={() => p.setDone(true)}><Trophy size={18} />{t('quiz.finish')}</button>}
        </div>
      )}
    </div>
  );
}
