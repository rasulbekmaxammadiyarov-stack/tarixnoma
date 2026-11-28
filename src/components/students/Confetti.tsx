import { useMemo } from 'react';

const COLORS = ['#D97706', '#F59E0B', '#FDE68A', '#B45309', '#1E293B', '#FAF6F0', '#7C2D12'];

/** Gold confetti burst (pure CSS). Re-mount with a new key to replay. */
export default function Confetti({ count = 90 }: { count?: number }) {
  const pieces = useMemo(() => Array.from({ length: count }, (_, i) => ({
    left: Math.random() * 100,
    delay: Math.random() * 0.6,
    dur: 2.2 + Math.random() * 1.8,
    dx: `${(Math.random() - 0.5) * 30}vw`,
    rot: `${(Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 720)}deg`,
    w: 6 + Math.random() * 8,
    h: 8 + Math.random() * 10,
    color: COLORS[i % COLORS.length],
    round: Math.random() > 0.7,
  })), [count]);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {pieces.map((p, i) => (
        <span key={i} className="absolute top-0 block"
          style={{
            left: `${p.left}%`, width: p.w, height: p.round ? p.w : p.h, background: p.color, borderRadius: p.round ? '50%' : 2,
            animation: `confetti-fall ${p.dur}s cubic-bezier(.2,.6,.4,1) ${p.delay}s both`,
            ['--dx' as string]: p.dx, ['--rot' as string]: p.rot,
          }} />
      ))}
    </div>
  );
}
