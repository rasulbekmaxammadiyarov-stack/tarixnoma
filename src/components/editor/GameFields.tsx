import { useMemo, useState } from 'react';
import { Search, Sparkles } from 'lucide-react';
import { useI18n } from '@/i18n';
import { GAME_GROUPS, GAME_META, META, type GameGroup } from '@/data/gameMeta';
import type { GameKind, Lang } from '@/data/types';
import { GameIcon } from '@/games/icons';
import { SAMPLES } from '@/games/samples';

/** Grouped, searchable list of all game kinds + the quick-entry text box. */
export default function GameFields({ kind, onKind, text, onText, lang, count, errors }: {
  kind?: GameKind;
  onKind: (k: GameKind) => void;
  text: string;
  onText: (s: string) => void;
  lang: Lang;
  count: number;
  errors: number[];
}) {
  const { t, tr } = useI18n();
  const [q, setQ] = useState('');
  const [group, setGroup] = useState<GameGroup | 'all'>('all');
  const meta = kind ? META[kind] : undefined;

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return GAME_META.filter((g) => (group === 'all' || g.group === group)
      && (!s || [g.title.uz, g.title.kaa, g.title.ru ?? '', g.rules.uz, g.rules.kaa, g.rules.ru ?? ''].some((x) => x.toLowerCase().includes(s))));
  }, [q, group]);

  const chip = (on: boolean) => `rounded-full border px-3 py-1 text-xs font-semibold ${on ? 'border-bronze bg-bronze text-white' : 'border-parchment-300 bg-parchment-50 text-navy-500 hover:border-bronze/50'}`;

  return (
    <div className="space-y-4" data-game-fields>
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="label !mb-0">{t('editor.gameKind')} · <span className="font-normal text-navy-500">{t('gameEdit.kinds', { n: GAME_META.length })}</span></span>
          <label className="relative block w-full sm:w-64">
            <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-navy-500" />
            <input className="input !py-1.5 !pl-8 text-sm" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('gameEdit.search')} data-game-search aria-label={t('gameEdit.search')} />
          </label>
        </div>
        <div className="mb-3 flex flex-wrap gap-1.5" role="tablist">
          <button type="button" className={chip(group === 'all')} onClick={() => setGroup('all')} data-game-group="all">{t('gameEdit.allGroups')}</button>
          {GAME_GROUPS.map((g) => <button type="button" key={g} className={chip(group === g)} onClick={() => setGroup(g)} data-game-group={g}>{t(`contest.group_${g}`)}</button>)}
        </div>
        <div className="max-h-80 space-y-3 overflow-y-auto rounded-xl border border-parchment-300 bg-parchment-100/50 p-2">
          {GAME_GROUPS.map((g) => {
            const list = shown.filter((x) => x.group === g);
            if (!list.length) return null;
            return (
              <div key={g}>
                <p className="mb-1 px-1 text-[11px] font-bold uppercase tracking-wide text-bronze-dark">{t(`contest.group_${g}`)}</p>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4">
                  {list.map((x) => {
                    const on = kind === x.kind;
                    return (
                      <button type="button" key={x.kind} aria-pressed={on} onClick={() => onKind(x.kind)} data-game-kind={x.kind} title={tr(x.rules)}
                        className={`flex items-center gap-2 rounded-lg border-2 px-2 py-1.5 text-left text-[13px] font-semibold leading-tight ${on ? 'border-bronze bg-bronze-pale text-bronze-dark' : 'border-parchment-300 bg-parchment-50 text-navy hover:border-bronze/50'}`}>
                        <GameIcon kind={x.kind} size={16} className="shrink-0 text-bronze" />{tr(x.title)}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
          {!shown.length && <p className="py-4 text-center text-sm text-navy-500">{t('gameEdit.noMatch')}</p>}
        </div>
      </div>

      {meta && (
        <>
          <p className="rounded-lg bg-parchment-100 px-3 py-2 text-sm text-ink" data-game-rules>{tr(meta.rules)}</p>
          <div>
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <span className="label !mb-0">{t('gameEdit.lines')} · <span className="rounded bg-navy px-1.5 py-0.5 text-[10px] font-bold text-parchment">{lang === 'kaa' ? 'QQ' : lang.toUpperCase()}</span></span>
              <button type="button" className="btn-ghost !px-2 !py-1 text-xs" data-game-sample
                onClick={() => onText(text.trim() ? `${text.trimEnd()}\n${SAMPLES[meta.format][lang]}` : SAMPLES[meta.format][lang])}>
                <Sparkles size={14} />{t('gameEdit.sample')}
              </button>
            </div>
            <p className="mb-1.5 text-xs text-navy-500" data-game-format={meta.format}>{t(`gameEdit.fmt_${meta.format}`)}</p>
            <textarea className="input min-h-[180px] font-mono text-[13px] leading-relaxed" value={text} onChange={(e) => onText(e.target.value)} rows={8} spellCheck={false} data-game-lines
              placeholder={SAMPLES[meta.format][lang].split('\n').slice(0, 2).join('\n')} />
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs">
              <span className={count >= meta.min ? 'font-semibold text-emerald-700' : 'font-semibold text-[#7C2D12]'} data-game-count={count}>{t('gameEdit.count', { n: count, min: meta.min })}</span>
              {errors.length > 0 && <span className="text-red-700" data-game-errors>{t('gameEdit.errors', { lines: errors.slice(0, 12).join(', ') })}</span>}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
