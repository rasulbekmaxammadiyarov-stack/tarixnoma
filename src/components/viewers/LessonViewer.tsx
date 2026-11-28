import { CalendarDays, ClipboardList, FileDown, Lightbulb, Printer, Target, Wrench, BookMarked, ExternalLink } from 'lucide-react';
import type { Resource } from '@/data/types';
import { useI18n } from '@/i18n';
import { topicById } from '@/data/topics';
import { yearLabel } from '@/data/resources';
import { LESSON_STAGES, downloadDoc, lessonPlanHtml, openPrint } from '@/lib/export';
import Modal from '../Modal';
import BookmarkButton from '../BookmarkButton';

export default function LessonViewer({ r, onClose }: { r: Resource; onClose: () => void }) {
  const { t, tr, lang } = useI18n();
  const topic = r.topicId ? topicById(r.topicId) : undefined;
  const html = () => lessonPlanHtml(r, t, tr, lang);
  const stageText = (key: string) => {
    if (!topic) return '';
    if (key === 'new') return topic.points.map(tr).join(' · ');
    if (key === 'practice') return topic.terms.map((x) => tr(x.term)).join(', ');
    if (key === 'assess') return topic.questions.map((q) => tr(q.q)).join(' ');
    if (key === 'home') return t('lesson.homeworkText');
    return '';
  };
  let elapsed = 0;

  return (
    <Modal
      title={tr(r.title)}
      subtitle={`${t('grade.label', { n: r.grade })} · ${t(`track.${r.track}`)} · ${t('typeSingle.lesson')}`}
      onClose={onClose}
      actions={<BookmarkButton id={r.id} />}
    >
      <div className="sticky top-0 z-10 flex flex-wrap gap-2 border-b border-parchment-300 bg-parchment-100/95 px-4 py-2.5 backdrop-blur sm:px-6">
        <button className="btn-primary" onClick={() => openPrint(html())}><Printer size={16} />{t('lesson.printPdf')}</button>
        <button className="btn-outline" onClick={() => downloadDoc(html(), tr(r.title))}><FileDown size={16} />{t('lesson.downloadDoc')}</button>
        {r.url && <a className="btn-outline" href={r.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} />{t('common.open')}</a>}
      </div>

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

          <Section icon={<Wrench size={18} />} title={t('lesson.equipment')}><p>{t('lesson.equipmentText')}</p></Section>

          <Section icon={<ClipboardList size={18} />} title={t('lesson.timeline')}>
            <ol className="relative space-y-3 border-l-2 border-bronze/30 pl-5">
              {LESSON_STAGES.map((s) => {
                const from = elapsed; elapsed += s.min;
                return (
                  <li key={s.key} className="relative">
                    <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-bronze bg-parchment-50" />
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className="font-semibold text-navy">{t(`lesson.stages.${s.key}`)}</span>
                      <span className="chip">{from}–{elapsed} {t('common.minutes')}</span>
                    </div>
                    {stageText(s.key) && <p className="mt-0.5 text-sm text-navy-500">{stageText(s.key)}</p>}
                  </li>
                );
              })}
            </ol>
            <div className="mt-3 flex h-2 overflow-hidden rounded-full">
              {LESSON_STAGES.map((s, i) => <div key={s.key} style={{ flex: s.min }} className={['bg-navy', 'bg-navy-500', 'bg-bronze', 'bg-bronze-light', 'bg-[#365314]', 'bg-navy-300'][i]} title={t(`lesson.stages.${s.key}`)} />)}
            </div>
          </Section>

          {topic && (
            <div className="grid gap-x-6 sm:grid-cols-2">
              <Section icon={<CalendarDays size={18} />} title={t('lesson.keyDates')}>
                <ul className="space-y-1.5">{topic.events.map((e, i) => <li key={i}><b className="font-crest text-bronze-dark">{yearLabel(e.year, lang)}</b> — {tr(e.text)}</li>)}</ul>
              </Section>
              <Section icon={<BookMarked size={18} />} title={t('lesson.keyTerms')}>
                <dl className="space-y-1.5">{topic.terms.map((x, i) => <div key={i}><dt className="inline font-semibold">{tr(x.term)}</dt> — <dd className="inline">{tr(x.def)}</dd></div>)}</dl>
              </Section>
            </div>
          )}

          <Section icon={<Lightbulb size={18} />} title={t('lesson.notes')}>
            <p className="rounded-lg border-l-4 border-bronze-light bg-bronze-pale px-4 py-3 text-sm">{t('lesson.noteText')}</p>
          </Section>
          <Section icon={<ClipboardList size={18} />} title={t('lesson.homework')}><p>{t('lesson.homeworkText')}</p></Section>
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
