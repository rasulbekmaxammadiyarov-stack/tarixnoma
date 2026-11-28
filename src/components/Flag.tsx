import { useId } from 'react';
import type { Lang } from '@/data/types';

/*
 * Inline SVG flag stickers (identical 3:2 frame, rounded corners and hairline border for all
 * languages), so they look the same on every OS. Emoji flags render as plain letters on Windows.
 * Drawn on a 60×40 grid; thin fimbriations are slightly widened so they stay visible at ~22px.
 */

/** Five-pointed star centred at (cx, cy) with outer radius r. */
const star = (cx: number, cy: number, r: number) => {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.4 : r;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(' ');
};

/** White crescent (opening right): a disc with an offset disc cut out via a mask. */
function Crescent({ id, cx, cy, r }: { id: string; cx: number; cy: number; r: number }) {
  return (
    <>
      <mask id={id}><rect width="60" height="40" fill="#fff" /><circle cx={cx + r * 0.38} cy={cy - r * 0.04} r={r * 0.84} fill="#000" /></mask>
      <circle cx={cx} cy={cy} r={r} fill="#fff" mask={`url(#${id})`} />
    </>
  );
}

function Karakalpakstan({ uid }: { uid: string }) {
  return (
    <>
      <rect width="60" height="13.2" fill="#0092BC" />
      <rect y="13.2" width="60" height="0.9" fill="#fff" />
      <rect y="14.1" width="60" height="1.4" fill="#D91A1A" />
      <rect y="15.5" width="60" height="9" fill="#FAC82A" />
      <rect y="24.5" width="60" height="1.4" fill="#D91A1A" />
      <rect y="25.9" width="60" height="0.9" fill="#fff" />
      <rect y="26.8" width="60" height="13.2" fill="#00952A" />
      {/* white crescent opening to the right */}
      <Crescent id={`${uid}m`} cx={8.4} cy={6.6} r={4.2} />
      {/* five stars: two above, three below */}
      <g fill="#fff">
        <polygon points={star(14.4, 4.4, 1.55)} />
        <polygon points={star(17.9, 4.4, 1.55)} />
        <polygon points={star(12.7, 8.2, 1.55)} />
        <polygon points={star(16.2, 8.2, 1.55)} />
        <polygon points={star(19.7, 8.2, 1.55)} />
      </g>
    </>
  );
}

function Uzbekistan({ uid }: { uid: string }) {
  // 12 stars in rows of 3, 4 and 5, right-aligned beside the crescent
  const rows: [number, number[]][] = [[3.4, [16.2, 18.2, 20.2]], [6.4, [14.2, 16.2, 18.2, 20.2]], [9.4, [12.2, 14.2, 16.2, 18.2, 20.2]]];
  return (
    <>
      <rect width="60" height="13.2" fill="#0099B5" />
      <rect y="13.2" width="60" height="1.1" fill="#CE1126" />
      <rect y="14.3" width="60" height="11.4" fill="#fff" />
      <rect y="25.7" width="60" height="1.1" fill="#CE1126" />
      <rect y="26.8" width="60" height="13.2" fill="#1EB53A" />
      <Crescent id={`${uid}m`} cx={7} cy={6.6} r={4.3} />
      <g fill="#fff">{rows.flatMap(([y, xs]) => xs.map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="0.62" />))}</g>
    </>
  );
}

function Russia() {
  return (
    <>
      <rect width="60" height="13.4" fill="#fff" />
      <rect y="13.3" width="60" height="13.4" fill="#0039A6" />
      <rect y="26.6" width="60" height="13.4" fill="#D52B1E" />
    </>
  );
}

const DRAW: Record<Lang, (p: { uid: string }) => JSX.Element> = { kaa: Karakalpakstan, uz: Uzbekistan, ru: Russia };

export default function Flag({ lang, className = '' }: { lang: Lang; className?: string }) {
  const Draw = DRAW[lang];
  const uid = `flag${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const id = `${uid}c`;
  return (
    <svg viewBox="0 0 60 40" width="22" height="15" aria-hidden="true" focusable="false" data-flag={lang}
      className={`inline-block shrink-0 drop-shadow-[0_1px_1px_rgba(0,0,0,.18)] ${className}`}>
      <clipPath id={id}><rect width="60" height="40" rx="6" /></clipPath>
      <g clipPath={`url(#${id})`}><Draw uid={uid} /></g>
      <rect x="0.5" y="0.5" width="59" height="39" rx="5.6" fill="none" stroke="rgba(15,23,42,.22)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
