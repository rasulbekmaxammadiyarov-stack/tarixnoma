import { useId } from 'react';

const ROMAN: Record<number, string> = { 5: 'V', 6: 'VI', 7: 'VII', 8: 'VIII', 9: 'IX', 10: 'X', 11: 'XI' };

/** Heraldic shield crest with the grade in Roman numerals. */
export default function Crest({ grade, size = 72, active = false }: { grade: number; size?: number; active?: boolean }) {
  // unique per instance: a hidden duplicate id (e.g. in the collapsed sidebar) would blank the gradient
  const id = `crest${useId().replace(/:/g, '')}`;
  return (
    <svg width={size} height={size * 1.15} viewBox="0 0 100 115" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={active ? '#D97706' : '#334155'} />
          <stop offset="1" stopColor={active ? '#8A3F07' : '#0F172A'} />
        </linearGradient>
      </defs>
      <path d="M50 4 92 16v34c0 30-19 50-42 61C27 100 8 80 8 50V16z" fill={`url(#${id}-g)`} stroke="#D97706" strokeWidth="3" />
      <path d="M50 12 84 22v28c0 25-15 42-34 52C31 92 16 75 16 50V22z" fill="none" stroke={active ? '#FDF3E1' : '#D97706'} strokeOpacity=".55" strokeWidth="1.2" />
      {/* laurel */}
      <g fill="none" stroke={active ? '#FDF3E1' : '#D97706'} strokeOpacity=".7" strokeWidth="1.6" strokeLinecap="round">
        <path d="M30 82c-6-8-8-18-6-28" /><path d="M70 82c6-8 8-18 6-28" />
        {[0, 1, 2, 3].map((i) => (
          <g key={i}>
            <path d={`M${26 - i * 0.6} ${78 - i * 7}l-6 -3`} />
            <path d={`M${74 + i * 0.6} ${78 - i * 7}l6 -3`} />
          </g>
        ))}
      </g>
      <text x="50" y="64" textAnchor="middle" fontFamily="Cinzel, serif" fontWeight="700" fontSize={ROMAN[grade].length > 3 ? 22 : 28} fill={active ? '#FFFFFF' : '#FAF6F0'}>{ROMAN[grade]}</text>
      <path d="M36 30h28" stroke="#D97706" strokeWidth="2" /><circle cx="50" cy="30" r="3" fill="#D97706" />
    </svg>
  );
}
