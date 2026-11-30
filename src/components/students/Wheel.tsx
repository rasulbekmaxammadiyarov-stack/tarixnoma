import { forwardRef, useImperativeHandle, useRef } from 'react';
import type { Student } from '@/data/types';
import { sfx } from '@/lib/sound';
import { useI18n } from '@/i18n';

export interface WheelHandle { spin: (winnerIndex: number) => Promise<void> }

const COLORS = [
  { bg: '#1E293B', fg: '#FAF6F0' }, { bg: '#B45309', fg: '#FFFFFF' },
  { bg: '#F2EADD', fg: '#1E293B' }, { bg: '#7C2D12', fg: '#FAF6F0' },
];
const R = 200;

function arc(i: number, n: number) {
  const a0 = (i / n) * 2 * Math.PI - Math.PI / 2, a1 = ((i + 1) / n) * 2 * Math.PI - Math.PI / 2;
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M0 0 L${R * Math.cos(a0)} ${R * Math.sin(a0)} A${R} ${R} 0 ${large} 1 ${R * Math.cos(a1)} ${R * Math.sin(a1)} Z`;
}
const short = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);

/** Historical "wheel of fortune": gold rim, studs and a bronze pointer at the top. */
const Wheel = forwardRef<WheelHandle, { students: Student[] }>(function Wheel({ students }, ref) {
  const label = useI18n().t('draw.wheelLabel');
  const g = useRef<SVGGElement>(null);
  const angle = useRef(0);
  const n = Math.max(students.length, 1);
  const seg = 360 / n;
  const font = n <= 6 ? 17 : n <= 10 ? 14 : n <= 16 ? 12 : n <= 24 ? 10 : n <= 36 ? 8 : 6.5;
  const maxChars = n <= 10 ? 16 : n <= 24 ? 14 : 11;

  useImperativeHandle(ref, () => ({
    spin: (k) => new Promise<void>((resolve) => {
      const start = angle.current;
      const center = (k + 0.5) * seg + (Math.random() - 0.5) * seg * 0.6;
      // pointer is at the top: the wheel angle under it is (-rotation) mod 360
      const delta = 360 * (5 + Math.floor(Math.random() * 2)) + (((-center - start) % 360) + 360) % 360;
      const target = start + delta;
      const dur = 4200 + Math.random() * 900;
      const t0 = performance.now();
      let lastSeg = Math.floor((((-start) % 360) + 360) % 360 / seg);
      const ease = (x: number) => 1 - Math.pow(1 - x, 4);
      const frame = (now: number) => {
        const p = Math.min(1, (now - t0) / dur);
        const a = start + delta * ease(p);
        angle.current = a;
        g.current?.setAttribute('transform', `rotate(${a})`);
        const under = Math.floor((((-a) % 360) + 360) % 360 / seg);
        if (under !== lastSeg) { lastSeg = under; sfx.tick(); }
        if (p < 1) requestAnimationFrame(frame);
        else { angle.current = target % 360; resolve(); }
      };
      requestAnimationFrame(frame);
    }),
  }), [seg]);

  return (
    <svg viewBox="-230 -240 460 470" className="mx-auto h-auto w-full max-w-[min(70vh,560px)]" role="img" aria-label={label}>
      <defs>
        <radialGradient id="rim" r="1"><stop offset=".86" stopColor="#8A3F07" /><stop offset=".93" stopColor="#F59E0B" /><stop offset="1" stopColor="#8A3F07" /></radialGradient>
        <radialGradient id="hub"><stop offset="0" stopColor="#FDE68A" /><stop offset="1" stopColor="#B45309" /></radialGradient>
      </defs>
      <circle r="222" fill="url(#rim)" />
      {Array.from({ length: 24 }, (_, i) => {
        const a = (i / 24) * 2 * Math.PI;
        return <circle key={i} cx={211 * Math.cos(a)} cy={211 * Math.sin(a)} r="4" fill="#FDE68A" stroke="#8A3F07" />;
      })}
      <g ref={g} transform={`rotate(${angle.current})`}>
        {students.map((s, i) => {
          const c = COLORS[(n % 4 === 1 && i === n - 1 ? 2 : i) % 4];
          const mid = (i + 0.5) * seg - 90;
          return (
            <g key={s.id}>
              <path d={arc(i, n)} fill={c.bg} stroke="#D97706" strokeWidth="1.2" />
              {/* names on the left half are flipped so they never read upside-down */}
              <text transform={`rotate(${mid}) translate(${R - 14} 0)${Math.cos((mid * Math.PI) / 180) < 0 ? ' rotate(180)' : ''}`}
                textAnchor={Math.cos((mid * Math.PI) / 180) < 0 ? 'start' : 'end'} dominantBaseline="central"
                fill={c.fg} fontSize={font} fontWeight="600" fontFamily="Inter, sans-serif">{short(s.name, maxChars)}</text>
            </g>
          );
        })}
        {students.length === 0 && <circle r={R} fill="#F2EADD" />}
      </g>
      <circle r="38" fill="url(#hub)" stroke="#8A3F07" strokeWidth="3" />
      <circle r="26" fill="#1E293B" stroke="#D97706" strokeWidth="2" />
      <text y="2" textAnchor="middle" dominantBaseline="central" fontFamily="Cinzel, serif" fontWeight="700" fontSize="22" fill="#F59E0B">T</text>
      {/* pointer */}
      <path d="M0 -196 L-18 -236 L18 -236 Z" fill="#D97706" stroke="#8A3F07" strokeWidth="3" strokeLinejoin="round" />
      <circle cy="-232" r="6" fill="#FDE68A" stroke="#8A3F07" strokeWidth="2" />
    </svg>
  );
});
export default Wheel;
