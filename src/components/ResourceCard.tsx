import { Clock, Gift, Languages, ListChecks, Lock, Paperclip, PenLine, Sparkles, UserRound } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import type { Resource } from '@/data/types';
import { useI18n } from '@/i18n';
import { useStore } from '@/context/store';
import { GRADE_THEMES } from '@/data/gradeThemes';
import TypeIcon, { TYPE_COLORS } from './TypeIcon';
import { GameIcon } from '@/games/icons';
import { META } from '@/data/gameMeta';
import ResourceActions from './ResourceActions';

const THUMB: Record<Resource['type'], string> = {
  lesson: 'linear-gradient(135deg,#334155 0%,#1E293B 55%,#0F172A 100%)',
  slides: 'linear-gradient(135deg,#C2410C 0%,#B45309 45%,#7A3306 100%)',
  video: 'linear-gradient(135deg,#9A3412 0%,#7C2D12 50%,#431407 100%)',
  quiz: 'linear-gradient(135deg,#4D7C0F 0%,#365314 55%,#1A2E05 100%)',
  game: 'linear-gradient(135deg,#6D28D9 0%,#4C1D95 55%,#2E1065 100%)',
};

function Thumb({ r }: { r: Resource }) {
  const { t, tr } = useI18n();
  const accent = GRADE_THEMES[r.grade].accent;
  return (
    <div className="relative h-28 overflow-hidden rounded-t-[11px]" style={{ background: THUMB[r.type] }}>
      {/* paper grain + vignette */}
      <div className="absolute inset-0 opacity-40 mix-blend-overlay" style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23n)' opacity='.5'/%3E%3C/svg%3E\")" }} />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_0%,rgba(255,255,255,.18),transparent_60%)]" />
      <div className="meander-light absolute inset-x-0 top-2 opacity-45" />
      {r.type === 'game' && r.game
        ? <GameIcon kind={r.game} size={92} className="absolute -right-3 -top-1 text-white/[.12] transition duration-500 group-hover:rotate-6" />
        : <TypeIcon type={r.type} size={92} strokeWidth={0.9} className="absolute -right-4 -top-2 text-white/[.09] transition duration-500 group-hover:rotate-6" />}
      <div className="absolute inset-x-4 bottom-3.5 flex items-end justify-between gap-2 text-parchment">
        {r.era
          ? <span className="tnum font-crest text-[1.6rem] font-bold leading-none drop-shadow">{tr(r.era)}</span>
          : <span className="font-crest text-sm font-bold uppercase tracking-[0.2em] text-parchment/85">{t('grade.label', { n: r.grade })}</span>}
        <span className="flex gap-1">
          {r.file && <span className="chip tnum border-white/20 bg-black/40 text-parchment" data-file-badge><Paperclip size={12} />{r.file.ext.toUpperCase()}</span>}
          {r.type === 'video' && r.durationMin && <span className="chip tnum border-white/20 bg-black/40 text-parchment"><Clock size={12} />{r.durationMin}:00</span>}
          {r.type === 'quiz' && r.quiz && <span className="chip tnum border-white/20 bg-black/30 text-parchment"><ListChecks size={12} />{r.quiz.mcq.length + (r.quiz.chrono?.length ? 1 : 0)}</span>}
        </span>
      </div>
      <div className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: accent }} title="" />
      {r.type === 'video' && (
        <div className="absolute inset-0 grid place-items-center">
          <div className="grid h-11 w-11 place-items-center rounded-full bg-parchment/90 pl-0.5 text-[#7C2D12] shadow-lg ring-4 ring-white/10 transition group-hover:scale-110">▶</div>
        </div>
      )}
    </div>
  );
}

export default function ResourceCard({ r, showGrade = false }: { r: Resource; showGrade?: boolean }) {
  const { t, tr } = useI18n();
  const { open } = useStore();
  const { canAccess, paidMode } = useAuth();
  return (
    <article className="group card flex min-w-0 cursor-pointer flex-col transition duration-200 hover:-translate-y-0.5 hover:shadow-lift" onClick={() => open(r)}
      onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) open(r); }} tabIndex={0} aria-label={tr(r.title)}>
      <Thumb r={r} />
      <div className="flex flex-1 flex-col px-4 pb-2 pt-3.5">
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <span className={`inline-flex min-w-0 max-w-full items-center gap-1 truncate rounded-md px-2 py-0.5 text-[11px] font-semibold ${TYPE_COLORS[r.type]}`}>
            {r.type === 'game' && r.game ? <GameIcon kind={r.game} size={12} /> : <TypeIcon type={r.type} size={12} />} {r.type === 'game' && r.game && META[r.game] ? tr(META[r.game].title) : t(`typeSingle.${r.type}`)}
          </span>
          {showGrade && <span className="chip">{t('grade.label', { n: r.grade })}</span>}
          {r.custom && <span className="chip border-bronze/30 bg-bronze-pale text-bronze-dark"><UserRound size={11} />{t('common.custom')}</span>}
          {r.edited && <span className="chip border-navy-300 bg-navy-50 text-navy-700"><PenLine size={11} />{t('common.edited')}</span>}
          {r.lang && <span className="chip"><Languages size={11} />{r.lang === 'kaa' ? 'QQ' : r.lang.toUpperCase()}</span>}
          {/* every material is Pro: the card says so only when it is locked for this user, or when it is a free sample */}
          {!canAccess(r.tier, r.locked) && <span className="chip border-bronze bg-gradient-to-r from-bronze-pale to-amber-100 font-bold text-bronze-dark" data-card-locked><Lock size={11} />PRO</span>}
          {paidMode && r.tier === 'free' && <span className="chip border-emerald-300 bg-emerald-50 font-bold text-emerald-800"><Gift size={11} />{t('tier.free')}</span>}
        </div>
        <h3 className="line-clamp-2 font-display text-[1.05rem] font-semibold leading-snug text-navy transition group-hover:text-bronze-dark">{tr(r.title)}</h3>
        <p className="mb-3 mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-navy-500">{tr(r.description)}</p>
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-bronze/10 pt-1.5">
          <span className="min-w-0 truncate text-[11px] font-medium uppercase tracking-wider text-navy-500">{r.tags[0] ? tr(r.tags[0]) : ''}</span>
          <div className="-mr-2 shrink-0"><ResourceActions r={r} size={17} /></div>
        </div>
      </div>
    </article>
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="frame flex flex-col items-center px-6 py-14 text-center">
      <Sparkles className="mb-3 text-bronze" />
      <p className="font-display text-xl text-navy">{title}</p>
      {hint && <p className="mt-1.5 max-w-md text-sm text-navy-500">{hint}</p>}
    </div>
  );
}
