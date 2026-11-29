import { useEffect, useMemo, useRef, useState } from 'react';
import { Feather, ScrollText } from 'lucide-react';
import type { L, QuoteItem } from '@/data/types';
import { useI18n } from '@/i18n';
import { shuffle } from '@/lib/export';
import { sfx } from '@/lib/sound';
import GameHud from './GameHud';
import type { GameMeta } from '@/data/gameMeta';
import { useArena } from './arena';
import { Final } from './ChoiceGame';

function optionsFor(q: QuoteItem, all: QuoteItem[]): L[] {
  const pool = [...q.distractors, ...all.map((x) => x.answer)].filter((x, i, arr) => x.uz.trim() && x.uz !== q.answer.uz && arr.findIndex((y) => y.uz === x.uz) === i);
  return shuffle([q.answer, ...shuffle(pool).slice(0, 3)]);
}

export default function SourceQuiz({ quotes, meta }: { quotes: QuoteItem[]; meta: GameMeta }) {
  const { t, tr } = useI18n();
  const arena = useArena();
  const [round, setRound] = useState(0);
  const rounds = useMemo(() => shuffle(quotes).map((q) => ({ q, options: optionsFor(q, quotes) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [quotes, round]);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [cur, setCur] = useState(rounds);
  if (cur !== rounds) { setCur(rounds); setI(0); setPicked(null); setScore(0); }
  const restart = () => setRound((r) => r + 1);

  const done = i >= rounds.length;
  useEffect(() => { if (!done) arena.newQuestion(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [i, round]);
  const seen = useRef(arena.expiredCount);
  const expire = useRef(() => {});
  useEffect(() => { if (arena.expiredCount !== seen.current) { seen.current = arena.expiredCount; expire.current(); } }, [arena.expiredCount]);
  if (done) return <Final onRestart={restart} />;
  const { q, options } = rounds[i];
  const pick = (o: L) => {
    if (picked) return;
    setPicked(o.uz);
    const ok = o.uz === q.answer.uz;
    if (ok) { setScore((s) => s + 1); sfx.correct(); } else sfx.wrong();
    arena.answered(ok, meta.points);
  };
  expire.current = () => { if (!picked) { setPicked('—'); sfx.wrong(); arena.answered(false, 0); } };

  return (
    <div>
      <GameHud onRestart={restart} stats={[{ label: t('quiz.question'), value: `${i + 1}/${rounds.length}` }, { label: t('common.score'), value: score }]} />
      {/* parchment scroll */}
      <div className="relative mx-auto max-w-3xl">
        <div className="absolute -left-1 -right-1 top-0 h-5 rounded-full bg-gradient-to-b from-bronze-dark to-bronze shadow" />
        <div className="absolute -left-1 -right-1 bottom-0 h-5 rounded-full bg-gradient-to-t from-bronze-dark to-bronze shadow" />
        <div className="mx-3 border-x border-parchment-400 bg-[linear-gradient(180deg,#F2EADD,#FBF6EC_20%,#FBF6EC_80%,#EFE3CF)] px-6 py-10 text-center sm:px-12">
          <ScrollText className="mx-auto mb-3 text-bronze" />
          <p className="font-display text-xl italic leading-relaxed text-navy sm:text-3xl">{tr(q.text)}</p>
          <div className="meander mx-auto mt-5 w-40 opacity-60" />
        </div>
      </div>
      <p className="mt-5 text-center font-semibold text-navy-500"><Feather size={16} className="mr-1 inline text-bronze" />{t('games.source.which')}</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {options.map((o) => {
          const state = !picked ? 'border-parchment-300 bg-parchment-50 hover:border-bronze'
            : o.uz === q.answer.uz ? 'border-emerald-600 bg-emerald-50' : o.uz === picked ? 'border-red-500 bg-red-50 animate-shake' : 'border-parchment-300 bg-parchment-50 opacity-60';
          return <button key={o.uz} data-option disabled={!!picked} onClick={() => pick(o)} className={`rounded-xl border-2 px-4 py-3 text-left font-semibold text-navy transition ${state}`}>{tr(o)}</button>;
        })}
      </div>
      {picked && (
        <div className="mt-4 rounded-xl border-l-4 border-bronze-light bg-bronze-pale px-4 py-3 animate-fade-in">
          <p className={`font-semibold ${picked === q.answer.uz ? 'text-emerald-700' : 'text-red-600'}`}>{picked === q.answer.uz ? t('common.correct') : `${t('common.wrong')} — ${tr(q.answer)}`}</p>
          {tr(q.note) && <p className="mt-1 text-sm text-ink">{tr(q.note)}</p>}
          <div className="mt-3 text-right"><button className="btn-primary" onClick={() => { setI(i + 1); setPicked(null); }}>{t('common.next')}</button></div>
        </div>
      )}
    </div>
  );
}
