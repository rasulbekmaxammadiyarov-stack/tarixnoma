import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Resource } from '@/data/types';
import { useI18n } from '@/i18n';
import { yearLabel } from '@/data/resources';
import { shuffleStable } from '@/lib/export';
import BrandMark from './BrandMark';

/** Off-screen print layer (see `.print-portal` rules in index.css). */
function Sheet({ r, kind, children }: { r: Resource; kind: string; children: ReactNode }) {
  const { t, tr } = useI18n();
  return createPortal(
    <div className="print-portal" aria-hidden="true">
      <header className="mb-5 flex items-center gap-3 border-b-2 border-double border-[#B45309] pb-3">
        <BrandMark size={44} simple />
        <div className="flex-1">
          <p className="font-crest text-[10px] font-bold uppercase tracking-[0.25em] text-[#B45309]">TarixNoma · {kind}</p>
          <h1 className="text-[22pt] font-semibold leading-tight text-[#1E293B]">{tr(r.title)}</h1>
        </div>
        <p className="text-right text-[9pt] text-[#475569]">{t('grade.label', { n: r.grade })}<br />{t(`track.${r.track}`)}</p>
      </header>
      {children}
      <footer className="mt-8 border-t border-[#D6C3A1] pt-2 text-[8pt] text-[#64748B]">TarixNoma — {t('app.tagline')}</footer>
    </div>,
    document.body,
  );
}

const H = ({ children }: { children: ReactNode }) => (
  <h2 className="mb-1.5 mt-5 break-after-avoid font-crest text-[10pt] font-bold uppercase tracking-[0.18em] text-[#B45309]">{children}</h2>
);

export function LessonSheet({ r }: { r: Resource }) {
  const { t, tr, lang } = useI18n();
  let elapsed = 0;
  return (
    <Sheet r={r} kind={t('print.lessonSheet')}>
      <p className="text-[11pt] italic text-[#334155]">{tr(r.description)}</p>
      {!!r.objectives?.length && <><H>{t('lesson.objectives')}</H><ol className="list-decimal space-y-0.5 pl-5 text-[11pt]">{r.objectives.map((o, i) => <li key={i}>{tr(o)}</li>)}</ol></>}
      {tr(r.equipment) && <><H>{t('lesson.equipment')}</H><p className="text-[11pt]">{tr(r.equipment)}</p></>}
      {!!r.stages?.length && (
        <>
          <H>{t('editor.stages')}</H>
          <table className="w-full border-collapse text-[10pt]">
            <thead><tr className="bg-[#F2EADD]"><th className="border border-[#D6C3A1] px-2 py-1 text-left">{t('editor.stageTitle')}</th><th className="w-20 border border-[#D6C3A1] px-2 py-1 text-left">{t('common.duration')}</th><th className="border border-[#D6C3A1] px-2 py-1 text-left">{t('editor.stageText')}</th></tr></thead>
            <tbody>
              {r.stages.map((s, i) => { const from = elapsed; elapsed += Number(s.min) || 0; return (
                <tr key={i} className="break-inside-avoid"><td className="border border-[#D6C3A1] px-2 py-1 font-semibold">{tr(s.title)}</td><td className="tnum border border-[#D6C3A1] px-2 py-1">{from}–{elapsed} {t('common.minutes')}</td><td className="border border-[#D6C3A1] px-2 py-1">{tr(s.text)}</td></tr>
              ); })}
            </tbody>
          </table>
        </>
      )}
      <div className="grid grid-cols-2 gap-6">
        {!!r.events?.length && <div><H>{t('lesson.keyDates')}</H><ul className="space-y-0.5 text-[10.5pt]">{r.events.map((e, i) => <li key={i}><b className="tnum">{yearLabel(e.year, lang)}</b> — {tr(e.text)}</li>)}</ul></div>}
        {!!r.terms?.length && <div><H>{t('lesson.keyTerms')}</H><ul className="space-y-0.5 text-[10.5pt]">{r.terms.map((x, i) => <li key={i}><b>{tr(x.term)}</b> — {tr(x.def)}</li>)}</ul></div>}
      </div>
      {tr(r.notes) && <><H>{t('lesson.notes')}</H><p className="whitespace-pre-line border-l-4 border-[#D97706] bg-[#FDF3E1] px-3 py-2 text-[10.5pt]">{tr(r.notes)}</p></>}
      {tr(r.homework) && <><H>{t('lesson.homework')}</H><p className="whitespace-pre-line text-[11pt]">{tr(r.homework)}</p></>}
    </Sheet>
  );
}

const LETTERS = 'ABCD';
export function QuizSheet({ r, withKey }: { r: Resource; withKey: boolean }) {
  const { t, tr, lang } = useI18n();
  const mcq = r.quiz?.mcq ?? [];
  const chrono = r.quiz?.chrono ?? [];
  return (
    <Sheet r={r} kind={withKey ? t('quiz.answerKey') : t('print.quizSheet')}>
      <div className="mb-4 grid grid-cols-[2fr_1fr_1fr] gap-4 text-[10.5pt]">
        {[t('print.student'), t('print.class'), t('print.date')].map((x) => <p key={x}>{x}: <span className="inline-block w-[70%] border-b border-[#475569]">&nbsp;</span></p>)}
      </div>
      <ol className="space-y-3">
        {mcq.map((q, i) => (
          <li key={i} className="break-inside-avoid text-[11pt]">
            <p className="font-semibold"><span className="tnum">{i + 1}.</span> {tr(q.q)}</p>
            <div className="mt-1 grid grid-cols-2 gap-x-6 gap-y-0.5 pl-5">
              {q.options.map((o, j) => (
                <p key={j} className={withKey && j === q.answer ? 'font-bold text-[#047857]' : ''}>
                  <span className="mr-1.5 inline-grid h-4 w-4 place-items-center rounded-full border border-[#475569] text-[8pt]">{LETTERS[j]}</span>{tr(o)}{withKey && j === q.answer ? ' ✓' : ''}
                </p>
              ))}
            </div>
          </li>
        ))}
        {chrono.length > 1 && (
          <li className="break-inside-avoid text-[11pt]">
            <p className="font-semibold"><span className="tnum">{mcq.length + 1}.</span> {t('quiz.order')}</p>
            <ul className="mt-1 space-y-1 pl-5">
              {(withKey ? [...chrono].sort((a, b) => a.year - b.year) : shuffleStable(chrono)).map((e, j) => (
                <li key={j} className="flex items-baseline gap-2">
                  <span className="tnum inline-block w-7 border-b border-[#475569] text-center">{withKey ? j + 1 : ''}</span>
                  {tr(e.text)}{withKey && <b className="tnum text-[#047857]"> — {yearLabel(e.year, lang)}</b>}
                </li>
              ))}
            </ul>
          </li>
        )}
      </ol>
      {!withKey && <p className="mt-6 text-right text-[10pt] text-[#475569]">{t('print.score')}: ______ / {mcq.length + (chrono.length > 1 ? 1 : 0)}</p>}
    </Sheet>
  );
}

/** Wait one frame so the sheet for the chosen variant is in the DOM, then open the print dialog. */
export function printNow() { requestAnimationFrame(() => requestAnimationFrame(() => window.print())); }
