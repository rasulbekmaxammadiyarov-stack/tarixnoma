import { useEffect, useMemo, useState } from 'react';
import { Hourglass, Lightbulb } from 'lucide-react';
import type { Lang, WordItem } from '@/data/types';
import { useI18n } from '@/i18n';
import { shuffle } from '@/lib/export';
import { sfx } from '@/lib/sound';
import GameHud from './GameHud';
import type { GameMeta } from '@/data/gameMeta';
import { useArena } from './arena';
import { Final } from './ChoiceGame';

const ATTEMPTS = 6;
const APOS = /[‘’'ʻ`ʼ]/;
const ALPHABET: Record<Lang, string[]> = {
  ru: 'А Б В Г Д Е Ё Ж З И Й К Л М Н О П Р С Т У Ф Х Ц Ч Ш Щ Ъ Ы Ь Э Ю Я'.split(' '),
  // updated Uzbek alphabet (Ğ Ö Ş Ç Ñ are single letters)
  uz: 'A B Ç D E F G Ğ H I J K L M N Ñ O Ö P Q R S Ş T U V X Y Z'.split(' '),
  kaa: 'A Á B D E F G Ǵ H X Í I J K Q L M N Ń O Ó P R S T U Ú V W Y Z C'.split(' '),
};
const up = (c: string) => (c === 'ı' ? 'Í' : c.toUpperCase());

/** Split a word into letter tokens (o‘ / g‘ count as one letter); other characters are shown as-is. */
function tokens(s: string): { ch: string; letter: boolean }[] {
  const out: { ch: string; letter: boolean }[] = [];
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (/[oOgG]/.test(c) && APOS.test(s[i + 1] ?? '')) { out.push({ ch: `${up(c)}‘`, letter: true }); i++; continue; }
    out.push({ ch: up(c), letter: /\p{L}/u.test(c) });
  }
  return out;
}

function Chest({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 200 160" className="h-36 w-44 drop-shadow-lg sm:h-44 sm:w-52" aria-hidden="true">
      <defs>
        <linearGradient id="wood" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#8A3F07" /><stop offset="1" stopColor="#5A2A06" /></linearGradient>
        <radialGradient id="glow"><stop offset="0" stopColor="#FDE68A" /><stop offset="1" stopColor="#FDE68A" stopOpacity="0" /></radialGradient>
      </defs>
      {open && <ellipse cx="100" cy="70" rx="90" ry="50" fill="url(#glow)"><animate attributeName="opacity" values=".6;1;.6" dur="1.6s" repeatCount="indefinite" /></ellipse>}
      <rect x="25" y="75" width="150" height="70" rx="6" fill="url(#wood)" stroke="#D97706" strokeWidth="3" />
      <path d="M25 95h150M25 125h150" stroke="#D97706" strokeWidth="2" opacity=".6" />
      {open && <g>{[60, 85, 110, 135].map((x, i) => <circle key={x} cx={x} cy={78 - (i % 2) * 6} r="9" fill="#F59E0B" stroke="#B45309" />)}</g>}
      <g style={{ transformOrigin: '100px 75px', transform: open ? 'rotate(-28deg) translate(-6px,-18px)' : 'none', transition: 'transform .7s cubic-bezier(.2,.8,.2,1.2)' }}>
        <path d="M25 75 Q25 30 100 30 Q175 30 175 75 Z" fill="url(#wood)" stroke="#D97706" strokeWidth="3" />
        <path d="M60 36v39M140 36v39" stroke="#D97706" strokeWidth="3" />
      </g>
      {!open && (
        <g transform="translate(100 88)">
          <rect x="-14" y="-4" width="28" height="26" rx="4" fill="#D97706" stroke="#8A3F07" strokeWidth="2" />
          <path d="M-8 -4v-8a8 8 0 0 1 16 0v8" fill="none" stroke="#D97706" strokeWidth="4" />
          <circle cy="7" r="3.5" fill="#5A2A06" /><path d="M0 9v7" stroke="#5A2A06" strokeWidth="2.5" />
        </g>
      )}
    </svg>
  );
}

export default function HistoryChest({ words, meta }: { words: WordItem[]; meta: GameMeta }) {
  const { t, tr, lang } = useI18n();
  const arena = useArena();
  const [round, setRound] = useState(0);
  const deck = useMemo(() => shuffle(words.filter((w) => w.answer.uz.trim())),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [words, round]);
  const [i, setI] = useState(0);
  const [guessed, setGuessed] = useState<Set<string>>(new Set());
  const [score, setScore] = useState(0);
  const [cur, setCur] = useState(deck);
  if (cur !== deck) { setCur(deck); setI(0); setGuessed(new Set()); setScore(0); }

  const item = deck[Math.min(i, deck.length - 1)];
  const toks = useMemo(() => tokens(item ? tr(item.answer) : ''), [item, tr]);
  const needed = new Set(toks.filter((x) => x.letter).map((x) => x.ch));
  const keyboard = [...ALPHABET[lang], ...[...needed].filter((c) => !ALPHABET[lang].includes(c))];
  const wrong = [...guessed].filter((c) => !needed.has(c)).length;
  const won = [...needed].every((c) => guessed.has(c));
  const lost = !won && wrong >= ATTEMPTS;
  const over = won || lost;

  const guess = (c: string) => {
    if (over || guessed.has(c)) return;
    const next = new Set(guessed).add(c);
    setGuessed(next);
    const nowWon = [...needed].every((x) => next.has(x));
    const nowLost = !nowWon && [...next].filter((x) => !needed.has(x)).length >= ATTEMPTS;
    if (nowWon) { setScore((s) => s + 1); sfx.unlock(); arena.answered(true, meta.points); } else if (needed.has(c)) sfx.tick(); else { sfx.wrong(); if (nowLost) arena.answered(false, 0); }
  };

  // physical keyboard (o' / g' via the apostrophe right after the letter)
  useEffect(() => {
    let last = '';
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || e.metaKey || e.ctrlKey) return;
      if (APOS.test(e.key) && /^[OG]$/.test(last)) { guess(`${last}‘`); return; }
      if (e.key.length === 1 && /\p{L}/u.test(e.key)) { last = up(e.key); if (keyboard.includes(last)) guess(last); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!deck.length) return null;
  if (i >= deck.length) return <Final onRestart={() => setRound((r) => r + 1)} extra={`${t('games.chest.opened')}: ${score} / ${deck.length}`} />;

  return (
    <div>
      <GameHud onRestart={() => setRound((r) => r + 1)} stats={[{ label: t('quiz.question'), value: `${i + 1}/${deck.length}` }, { label: t('games.chest.opened'), value: score }]} />
      <div className="grid gap-5 md:grid-cols-[auto_1fr] md:items-center">
        <div className="flex flex-col items-center">
          <Chest open={won} />
          {/* hourglass: remaining attempts */}
          <div className="mt-2 flex items-center gap-1" aria-label={t('games.chest.attempts', { n: ATTEMPTS - wrong })}>
            {Array.from({ length: ATTEMPTS }, (_, k) => (
              <Hourglass key={k} size={20} className={k < ATTEMPTS - wrong ? 'text-bronze' : 'text-parchment-400'} />
            ))}
          </div>
          <p className="mt-1 text-xs text-navy-500">{t('games.chest.attempts', { n: ATTEMPTS - wrong })}</p>
        </div>
        <div>
          <div className="frame p-4">
            <p className="kicker mb-1 flex items-center gap-1.5"><Lightbulb size={14} />{t('games.chest.clue')}</p>
            <p className="font-display text-lg leading-snug text-navy sm:text-2xl">{tr(item.clue)}</p>
          </div>
          <div className={`mt-4 flex flex-wrap justify-center gap-1.5 md:justify-start ${lost ? 'animate-shake' : ''}`}>
            {toks.map((x, k) => x.letter ? (
              <span key={k} className={`grid h-11 min-w-[2.25rem] place-items-center rounded-md border-b-4 px-1 font-crest text-xl font-bold sm:h-12 sm:text-2xl
                ${guessed.has(x.ch) ? 'border-bronze bg-parchment-50 text-navy' : lost ? 'border-red-400 bg-red-50 text-red-700' : 'border-navy bg-parchment-200 text-transparent'}`}>
                {guessed.has(x.ch) || lost ? x.ch : '·'}
              </span>
            ) : <span key={k} className="grid h-11 w-4 place-items-center font-crest text-xl text-navy-500 sm:h-12">{x.ch === ' ' ? '' : x.ch}</span>)}
          </div>
        </div>
      </div>

      {over ? (
        <div className={`mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 animate-pop ${won ? 'border-emerald-600 bg-emerald-50' : 'border-red-400 bg-red-50'}`}>
          <p className={`font-semibold ${won ? 'text-emerald-800' : 'text-red-700'}`}>{won ? t('games.chest.won') : `${t('games.chest.lost')}: ${tr(item.answer)}`}</p>
          <button className="btn-primary" onClick={() => { setI(i + 1); setGuessed(new Set()); }}>{t('common.next')}</button>
        </div>
      ) : (
        <div className="mt-5 flex flex-wrap justify-center gap-1.5">
          {keyboard.map((c) => {
            const used = guessed.has(c);
            const hit = used && needed.has(c);
            return (
              <button key={c} onClick={() => guess(c)} disabled={used}
                className={`h-11 min-w-[2.75rem] rounded-lg border-2 px-2 font-crest text-lg font-bold transition
                  ${!used ? 'border-parchment-400 bg-parchment-50 text-navy hover:border-bronze hover:bg-bronze-pale' : hit ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-parchment-300 bg-parchment-200 text-navy-300 line-through'}`}>
                {c}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
