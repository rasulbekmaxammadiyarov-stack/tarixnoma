import { useId } from 'react';
import { GRADE_THEMES, MOTIF_PATHS } from '@/data/gradeThemes';
import type { Grade } from '@/data/types';

const ROMAN: Record<number, string> = { 5: 'V', 6: 'VI', 7: 'VII', 8: 'VIII', 9: 'IX', 10: 'X', 11: 'XI' };

/** Heraldic shield for a grade: era colour, era emblem and the Roman numeral. */
export default function Crest({ grade, size = 72, active = false }: { grade: number; size?: number; active?: boolean }) {
  const th = GRADE_THEMES[grade as Grade];
  const id = `crest${useId().replace(/:/g, '')}`;
  const small = size < 32;
  return (
    <svg width={size} height={size * 1.15} viewBox="0 0 100 115" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={th.accent} />
          <stop offset="1" stopColor={th.deep} />
        </linearGradient>
        <linearGradient id={`${id}r`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FDE68A" /><stop offset=".5" stopColor="#D97706" /><stop offset="1" stopColor="#8A3F07" />
        </linearGradient>
      </defs>
      <path d="M50 4 92 16v34c0 30-19 50-42 61C27 100 8 80 8 50V16z" fill={`url(#${id}g)`} stroke={`url(#${id}r)`} strokeWidth={active ? 5 : 4} />
      {!small && <path d="M50 12 84 22v28c0 25-15 42-34 52C31 92 16 75 16 50V22z" fill="none" stroke="#FDE68A" strokeOpacity=".35" strokeWidth="1.2" />}
      {/* era emblem */}
      <g transform={small ? 'translate(28 18) scale(1.85)' : 'translate(38 18) scale(1)'} fill="none" stroke="#FDE68A" strokeWidth={small ? 1.8 : 1.6} strokeLinecap="round" strokeLinejoin="round">
        <path d={MOTIF_PATHS[th.motif]} />
      </g>
      {!small && (
        <>
          <path d="M30 50h40" stroke="#FDE68A" strokeOpacity=".5" strokeWidth="1" />
          <text x="50" y="78" textAnchor="middle" fontFamily="Cinzel, serif" fontWeight="700" fontSize={ROMAN[grade].length > 3 ? 24 : 30} fill="#FFF8EB">{ROMAN[grade]}</text>
          {/* laurel */}
          <g fill="none" stroke="#FDE68A" strokeOpacity=".55" strokeWidth="1.4" strokeLinecap="round">
            <path d="M28 88c-5-6-7-13-6-21" /><path d="M72 88c5-6 7-13 6-21" />
            {[0, 1, 2].map((i) => <g key={i}><path d={`M${24 - i * 0.6} ${84 - i * 7}l-5 -3`} /><path d={`M${76 + i * 0.6} ${84 - i * 7}l5 -3`} /></g>)}
          </g>
        </>
      )}
      {active && !small && <circle cx="50" cy="104" r="3" fill="#FDE68A" />}
    </svg>
  );
}
