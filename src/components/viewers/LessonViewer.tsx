import { CalendarDays, ClipboardList, FileDown, Lightbulb, Printer, Target, Wrench, BookMarked, ExternalLink } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import type { Resource } from '@/data/types';
import { useI18n } from '@/i18n';
import { yearLabel } from '@/data/resources';
import { downloadDoc, lessonPlanHtml } from '@/lib/export';
import { LessonSheet, printNow } from '../PrintSheet';
import Modal from '../Modal';
import ResourceActions from '../ResourceActions';

export default function LessonViewer({ r, onClose }: { r: Resource; onClose: () => void }) {
  const { t, tr, lang } = useI18n();
  const { canSave } = useAuth();
  const html = () => lessonPlanHtml(r, t, tr, lang);
  const stages = r.stages ?? [];
  const events = r.events ?? [];
  const terms = r.terms ?? [];
  let elapsed = 0;

  return (
    <Modal
      title={tr(r.title)}
      subtitle={`${t('grade.label', { n: r.grade })} · ${t(`track.${r.track}`)} · ${t('typeSingle.lesson')}`}
      onClose={onClose}
      actions={<ResourceActions r={r} />}
    >
      {(canSave || r.url) && (
      <div className="sticky top-0 z-10 flex flex-wrap gap-2 border-b border-parchment-300 bg-parchment-100/95 px-4 py-2.5 backdrop-blur sm:px-6">
          {canSave && <><button className="btn-primary" onClick={printNow}><Printer size={16} />{t('print.printSheet')}</button>
          <button className="btn-outline" onClick={() => downloadDoc(html(), tr(r.title))}><FileDown size={16} />{t('lesson.downloadDoc')}</button></>}
          {r.url && <a className="btn-outline" href={r.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} />{t('common.open')}</a>}
        </div>
      )}

      {canSave && <LessonSheet r={r} />}
      {/* Document preview styled like an archival sheet */}
      <div className="bg-parchment-200/60 p-3 sm:p-6">
        <div className="frame mx-auto max-w-3xl p-5 sm:p-8">
          <p className="kicker">{t('typeSingle.lesson')} · {t('grade.label', { n: r.grade })}</p>
          <h3 className="mt-1 text-2xl font-semibold text-navy sm:text-3xl">{tr(r.title)}</h3>
          <div className="meander my-4" />
          <p className="text-navy-700">{tr(r.description)}</p>

          {!!r.objectives?.length && (
            <Section icon={<Target size={18} />} title={t('lesson.objectives')}>
              <ol className="list-decimal space-y-1 pl-5">{r.objectives.map((o, i) => <li key={i}>{tr(o)}</li>)}</ol>
            </Section>
          )}

          {tr(r.equipment) && <Section icon={<Wrench size={18} />} title={t('lesson.equipment')}><p>{tr(r.equipment)}</p></Section>}

          <Section icon={<ClipboardList size={18} />} title={t('editor.stages')}>
            <ol className="relative space-y-3 border-l-2 border-bronze/30 pl-5">
              {stages.map((s, i) => {
                const from = elapsed; elapsed += Number(s.min) || 0;
                return (
                  <li key={i} className="relative">
                    <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-bronze bg-parchment-50" />
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className="font-semibold text-navy">{tr(s.title)}</span>
                      <span className="chip">{from}–{elapsed} {t('common.minutes')}</span>
                    </div>
                    {tr(s.text) && <p className="mt-0.5 text-sm text-navy-500">{tr(s.text)}</p>}
                  </li>
                );
              })}
            </ol>
            {stages.length > 0 && (
              <div className="mt-3 flex h-2 overflow-hidden rounded-full">
                {stages.map((s, i) => <div key={i} style={{ flex: Number(s.min) || 0 }} className={['bg-navy', 'bg-navy-500', 'bg-bronze', 'bg-bronze-light', 'bg-[#365314]', 'bg-navy-300'][i % 6]} title={tr(s.title)} />)}
              </div>
            )}
          </Section>

          {(events.length > 0 || terms.length > 0) && (
            <div className="grid gap-x-6 sm:grid-cols-2">
              {events.length > 0 && (
                <Section icon={<CalendarDays size={18} />} title={t('lesson.keyDates')}>
                  <ul className="space-y-1.5">{events.map((e, i) => <li key={i}><b className="font-crest text-bronze-dark">{yearLabel(e.year, lang)}</b> — {tr(e.text)}</li>)}</ul>
                </Section>
              )}
              {terms.length > 0 && (
                <Section icon={<BookMarked size={18} />} title={t('lesson.keyTerms')}>
                  <dl className="space-y-1.5">{terms.map((x, i) => <div key={i}><dt className="inline font-semibold">{tr(x.term)}</dt> — <dd className="inline">{tr(x.def)}</dd></div>)}</dl>
                </Section>
              )}
            </div>
          )}

          {tr(r.notes) && <Section icon={<Lightbulb size={18} />} title={t('lesson.notes')}>
            <p className="whitespace-pre-line rounded-lg border-l-4 border-bronze-light bg-bronze-pale px-4 py-3 text-sm">{tr(r.notes)}</p>
          </Section>}
          {tr(r.homework) && <Section icon={<ClipboardList size={18} />} title={t('lesson.homework')}><p className="whitespace-pre-line">{tr(r.homework)}</p></Section>}
        </div>
      </div>
    </Modal>
  );
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <h4 className="mb-2 flex items-center gap-2 font-sans text-sm font-bold uppercase tracking-wider text-bronze">{icon}{title}</h4>
      <div className="text-[15px] leading-relaxed text-ink">{children}</div>
    </section>
  );
}
