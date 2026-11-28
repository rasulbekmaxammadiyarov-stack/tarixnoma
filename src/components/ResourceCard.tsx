import { Clock, Layers, ListChecks, Sparkles, Trash2, UserRound } from 'lucide-react';
import type { Resource } from '@/data/types';
import { useI18n } from '@/i18n';
import { useStore } from '@/context/store';
import TypeIcon, { TYPE_COLORS } from './TypeIcon';
import BookmarkButton from './BookmarkButton';
import { yearLabel } from '@/data/resources';
import { topicById } from '@/data/topics';

function Thumb({ r }: { r: Resource }) {
  const { tr, lang } = useI18n();
  const topic = r.topicId ? topicById(r.topicId) : undefined;
  const firstYear = topic?.events[0];
  const pattern = {
    lesson: 'from-navy to-navy-700', slides: 'from-bronze to-bronze-dark', video: 'from-[#7C2D12] to-[#431407]',
    quiz: 'from-[#365314] to-[#1a2e05]', game: 'from-[#4C1D95] to-[#2e1065]',
  }[r.type];
  return (
    <div className={`relative h-28 overflow-hidden rounded-t-xl bg-gradient-to-br ${pattern}`}>
      <div className="meander-light absolute inset-x-0 top-2 opacity-60" />
      <div className="meander-light absolute inset-x-0 bottom-2 rotate-180 opacity-60" />
      <TypeIcon type={r.type} size={84} strokeWidth={1} className="absolute -right-3 -top-1 text-white/10" />
      <div className="absolute inset-x-4 bottom-6 flex items-end justify-between gap-2 text-parchment">
        <span className="font-crest text-2xl font-bold drop-shadow">{firstYear ? yearLabel(firstYear.year, lang) : `${r.grade}`}</span>
        {r.type === 'slides' && r.slides && <span className="chip border-white/20 bg-black/30 text-parchment"><Layers size={12} />{r.slides.length}</span>}
        {r.type === 'video' && r.durationMin && <span className="chip border-white/20 bg-black/40 text-parchment"><Clock size={12} />{r.durationMin}:00</span>}
        {r.type === 'quiz' && r.quiz && <span className="chip border-white/20 bg-black/30 text-parchment"><ListChecks size={12} />{r.quiz.mcq.length + (r.quiz.chrono?.length ? 1 : 0)}</span>}
      </div>
      {r.type === 'video' && (
        <div className="absolute inset-0 grid place-items-center">
          <div className="grid h-11 w-11 place-items-center rounded-full bg-parchment/90 text-[#7C2D12] shadow-lg transition group-hover:scale-110">▶</div>
        </div>
      )}
      <span className="sr-only">{tr(r.title)}</span>
    </div>
  );
}

export default function ResourceCard({ r, showGrade = false }: { r: Resource; showGrade?: boolean }) {
  const { t, tr } = useI18n();
  const { open, removeCustom } = useStore();
  return (
    <article className="group card flex cursor-pointer flex-col transition hover:-translate-y-0.5 hover:border-bronze/60 hover:shadow-lift" onClick={() => open(r)}>
      <Thumb r={r} />
      <div className="flex flex-1 flex-col p-4">
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${TYPE_COLORS[r.type]}`}>
            <TypeIcon type={r.type} size={12} /> {t(`typeSingle.${r.type}`)}
          </span>
          {showGrade && <span className="chip">{t('grade.label', { n: r.grade })}</span>}
          {r.custom && <span className="chip border-bronze/30 bg-bronze-pale text-bronze-dark"><UserRound size={11} />{t('common.custom')}</span>}
        </div>
        <h3 className="line-clamp-2 text-base font-semibold leading-snug text-navy group-hover:text-bronze-dark">{tr(r.title)}</h3>
        <p className="mt-1 line-clamp-2 text-sm text-navy-500">{tr(r.description)}</p>
        <div className="mt-auto flex items-center justify-between pt-3">
          <div className="flex min-w-0 flex-wrap gap-1">
            {r.tags.slice(0, 2).map((tag, i) => <span key={i} className="chip truncate">{tr(tag)}</span>)}
          </div>
          <div className="flex shrink-0 items-center">
            {r.custom && (
              <button className="rounded-lg p-2 text-navy-500 hover:bg-red-50 hover:text-red-700" onClick={(e) => { e.stopPropagation(); removeCustom(r.id); }} aria-label={t('common.remove')} title={t('common.remove')}>
                <Trash2 size={16} />
              </button>
            )}
            <BookmarkButton id={r.id} />
          </div>
        </div>
      </div>
    </article>
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="frame flex flex-col items-center px-6 py-12 text-center">
      <Sparkles className="mb-3 text-bronze" />
      <p className="font-display text-lg text-navy">{title}</p>
      {hint && <p className="mt-1 max-w-md text-sm text-navy-500">{hint}</p>}
    </div>
  );
}
