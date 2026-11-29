import { useState } from 'react';
import { ArrowLeftRight, Expand, Minimize, Pause, Play, RotateCcw, Shield, Timer, TimerOff, Trophy } from 'lucide-react';
import { useI18n } from '@/i18n';
import type { TimerMode } from '@/data/gameMeta';
import { clock, useArena, type Team } from './arena';

const PRESETS: Record<Exclude<TimerMode, 'off'>, number[]> = { question: [10, 15, 30, 45, 60], round: [60, 90, 120, 180] };

/** "2 Guruh Bahsi va Taymer" panel: both teams' scores, turn, quick points and the countdown. */
export default function ArenaPanel({ projector, onProjector }: { projector: boolean; onProjector: () => void }) {
  const { t } = useI18n();
  const a = useArena();
  const warn = a.mode !== 'off' && a.left <= 5 && a.left > 0 && a.running;
  const big = projector;

  return (
    <section aria-label={t('arena.title')} data-arena
      className={`relative overflow-hidden rounded-2xl border border-bronze/40 bg-[#0F172A] text-parchment shadow-lift ${big ? 'p-4 sm:p-6' : 'p-3'}`}>
      <div className={`grid items-stretch gap-3 ${big ? 'lg:grid-cols-[1fr_minmax(320px,auto)_1fr]' : 'grid-cols-2 lg:grid-cols-[1fr_auto_1fr]'}`}>
        <TeamCard team={0} big={big} />
        {/* timer */}
        <div className={`order-first col-span-2 flex flex-col items-center justify-center rounded-xl border px-3 py-2 transition lg:order-none lg:col-span-1
          ${a.expired ? 'animate-pulse border-red-500 bg-red-900/60' : warn ? 'border-red-400 bg-red-950/40' : 'border-white/10 bg-white/5'}`}>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg bg-black/30 p-0.5 text-[11px] font-semibold" role="radiogroup" aria-label={t('arena.mode')}>
              {(['question', 'round', 'off'] as const).map((m) => (
                <button key={m} role="radio" aria-checked={a.mode === m} onClick={() => a.setMode(m)}
                  className={`flex items-center gap-1 rounded-md px-2 py-1 transition ${a.mode === m ? 'bg-bronze text-white' : 'text-parchment/70 hover:text-parchment'}`}>
                  {m === 'off' ? <TimerOff size={12} /> : <Timer size={12} />}{t(`arena.mode_${m}`)}
                </button>
              ))}
            </div>
          </div>

          {a.mode === 'off' ? (
            <p className={`my-1 font-display italic text-parchment/80 ${big ? 'text-4xl sm:text-5xl' : 'text-2xl'}`} data-arena-clock="off">{t('arena.free')}</p>
          ) : (
            <p role="timer" aria-live="off" data-arena-clock={a.left}
              className={`tnum my-0.5 font-crest font-bold leading-none ${a.expired || warn ? 'text-red-400' : 'text-bronze-light'} ${big ? 'text-[5.5rem] sm:text-[8rem]' : 'text-5xl'}`}>
              {clock(a.left)}
            </p>
          )}
          {a.expired && <p className={`font-crest font-bold uppercase tracking-widest text-red-300 ${big ? 'text-2xl' : 'text-xs'}`} role="status">{t('arena.timeUp')}</p>}

          {a.mode !== 'off' && (
            <>
              <div className="mt-1 flex flex-wrap justify-center gap-1">
                {PRESETS[a.mode].map((s) => (
                  <button key={s} onClick={() => a.setPreset(s)} className={`tnum rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${a.preset === s ? 'bg-parchment text-navy' : 'bg-white/10 text-parchment/80 hover:bg-white/20'}`}>{s}s</button>
                ))}
              </div>
              <div className="mt-2 flex items-center gap-1.5">
                <button className="rounded-lg bg-white/10 px-2 py-1.5 text-xs font-bold hover:bg-white/20" onClick={() => a.addTime(-10)} aria-label={t('arena.minus10')}>−10s</button>
                <button className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold ${a.running ? 'bg-parchment text-navy' : 'bg-bronze text-white'} ${big ? 'text-lg' : 'text-sm'}`}
                  onClick={a.toggle} aria-label={a.running ? t('arena.pause') : t('arena.start')} title={t('arena.spaceHint')} data-arena-toggle>
                  {a.running ? <Pause size={16} /> : <Play size={16} />}{a.running ? t('arena.pause') : t('arena.start')}
                </button>
                <button className="rounded-lg bg-white/10 px-2 py-1.5 text-xs font-bold hover:bg-white/20" onClick={() => a.addTime(10)} aria-label={t('arena.plus10')}>+10s</button>
                <button className="rounded-lg bg-white/10 p-1.5 hover:bg-white/20" onClick={a.reset} aria-label={t('arena.reset')} title={t('arena.reset')}><RotateCcw size={15} /></button>
              </div>
            </>
          )}
          <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-parchment/70">
            <button className="flex items-center gap-1 rounded-md bg-white/10 px-2 py-1 font-semibold text-parchment hover:bg-white/20" onClick={() => a.switchTurn()} aria-label={t('arena.switchTurn')}>
              <ArrowLeftRight size={13} />{t('arena.turn')}: <span className="max-w-[9rem] truncate text-bronze-light">{a.names[a.turn]}</span>
            </button>
            <label className="flex cursor-pointer items-center gap-1"><input type="checkbox" className="accent-bronze" checked={a.autoTurn} onChange={(e) => a.setAutoTurn(e.target.checked)} />{t('arena.autoTurn')}</label>
            <button className="flex items-center gap-1 rounded-md px-1.5 py-1 hover:bg-white/10" onClick={a.resetScores} title={t('arena.resetScores')}><RotateCcw size={12} />{t('arena.resetScores')}</button>
            <button className="flex items-center gap-1 rounded-md bg-white/10 px-2 py-1 font-semibold text-parchment hover:bg-white/20" onClick={onProjector} data-arena-projector>
              {projector ? <Minimize size={13} /> : <Expand size={13} />}{projector ? t('arena.exitProjector') : t('arena.projector')}
            </button>
          </div>
          {!big && <p className="mt-1 hidden text-[10px] text-parchment/50 sm:block">{t('arena.spaceHint')}</p>}
        </div>
        <TeamCard team={1} big={big} />
      </div>
    </section>
  );
}

function TeamCard({ team, big }: { team: Team; big: boolean }) {
  const { t } = useI18n();
  const a = useArena();
  const [edit, setEdit] = useState(false);
  const active = a.turn === team;
  const lead = a.scores[team] > a.scores[team === 0 ? 1 : 0];
  return (
    <div data-team={team} className={`flex min-w-0 flex-col rounded-xl border-2 p-3 transition ${team === 0 ? 'bg-navy' : 'bg-[#4A1D0A]'} ${active ? 'border-bronze-light ring-4 ring-bronze-light/25' : 'border-white/10'}`}>
      <div className="flex items-center gap-2">
        <button onClick={() => a.switchTurn(team)} className="shrink-0" aria-label={`${t('arena.turn')}: ${a.names[team]}`} title={t('arena.giveTurn')}>
          <Shield size={big ? 26 : 18} className={active ? 'text-bronze-light' : 'text-parchment/40'} />
        </button>
        {edit ? (
          <input autoFocus className="min-w-0 flex-1 rounded bg-white/10 px-1.5 py-0.5 font-display text-lg text-parchment outline-none ring-1 ring-bronze-light" value={a.names[team]}
            onChange={(e) => a.setName(team, e.target.value)} onBlur={() => setEdit(false)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') setEdit(false); }} aria-label={t('arena.teamName', { n: team + 1 })} />
        ) : (
          <button className={`min-w-0 flex-1 truncate text-left font-display ${big ? 'text-2xl sm:text-3xl' : 'text-lg'}`} onClick={() => setEdit(true)} title={t('arena.rename')}>{a.names[team]}</button>
        )}
        {lead && <Trophy size={big ? 22 : 15} className="shrink-0 text-bronze-light" aria-hidden="true" />}
      </div>
      <p className={`tnum mt-1 font-crest font-bold leading-none text-bronze-light ${big ? 'text-6xl sm:text-7xl' : 'text-4xl'}`} data-score={team}>{a.scores[team]}</p>
      <div className="mt-auto flex flex-wrap gap-1 pt-2">
        {[10, 20, -10].map((p) => (
          <button key={p} onClick={() => a.award(p, team)} aria-label={`${a.names[team]} ${p > 0 ? '+' : ''}${p}`}
            className={`tnum flex-1 rounded-md px-1.5 py-1 font-bold transition ${big ? 'text-lg' : 'text-xs'} ${p > 0 ? 'bg-emerald-600/80 hover:bg-emerald-600' : 'bg-red-700/70 hover:bg-red-700'}`}>
            {p > 0 ? `+${p}` : `−${-p}`}
          </button>
        ))}
      </div>
      {active && <p className={`mt-1 text-center font-semibold uppercase tracking-wider text-bronze-light ${big ? 'text-sm' : 'text-[10px]'}`}>{t('arena.yourTurn')}</p>}
    </div>
  );
}
