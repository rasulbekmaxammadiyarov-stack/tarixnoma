import { useId } from 'react';

/**
 * TarixNoma emblem: a navy medallion with an astrolabe ring, a gold ribbed
 * Samarkand-style dome on its drum, and an open book ("noma") at its base.
 * `simple` drops the fine astrolabe ticks for very small sizes (favicon-like).
 */
export default function BrandMark({ size = 40, simple = false, className = '' }: { size?: number; simple?: boolean; className?: string }) {
  const raw = useId().replace(/:/g, '');
  const id = (k: string) => `tn-${raw}-${k}`;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} role="img" aria-label="TarixNoma">
      <defs>
        <radialGradient id={id('bg')} cx="50%" cy="38%" r="65%">
          <stop offset="0" stopColor="#334155" />
          <stop offset="1" stopColor="#0F172A" />
        </radialGradient>
        <linearGradient id={id('gold')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FDE68A" />
          <stop offset=".45" stopColor="#F59E0B" />
          <stop offset="1" stopColor="#B45309" />
        </linearGradient>
        <linearGradient id={id('dome')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#B45309" />
          <stop offset=".35" stopColor="#FCD34D" />
          <stop offset=".6" stopColor="#F59E0B" />
          <stop offset="1" stopColor="#92400E" />
        </linearGradient>
      </defs>

      {/* medallion */}
      <circle cx="32" cy="32" r="30.5" fill={`url(#${id('bg')})`} stroke={`url(#${id('gold')})`} strokeWidth="2.5" />
      {/* astrolabe ring */}
      <circle cx="32" cy="32" r="25" fill="none" stroke="#D97706" strokeOpacity=".7" strokeWidth="1" />
      {!simple && (
        <g stroke="#F59E0B" strokeOpacity=".75" strokeWidth="1" strokeLinecap="round">
          {Array.from({ length: 24 }, (_, i) => {
            const a = (i * Math.PI) / 12;
            const r1 = i % 6 === 0 ? 21.8 : 23.2;
            return <line key={i} x1={32 + r1 * Math.cos(a)} y1={32 + r1 * Math.sin(a)} x2={32 + 25 * Math.cos(a)} y2={32 + 25 * Math.sin(a)} />;
          })}
        </g>
      )}
      {/* rete arc behind the dome */}
      {!simple && <path d="M12.5 30a19.5 19.5 0 0 1 39 0" fill="none" stroke="#D97706" strokeOpacity=".45" strokeWidth="1" strokeDasharray="1.5 1.5" />}

      {/* the small (favicon) variant enlarges the artwork so the dome stays legible at 16px */}
      <g transform={simple ? 'translate(32 33) scale(1.12) translate(-32 -31)' : undefined}>
      {/* finial with crescent */}
      <path d="M32 13.2V8.6" stroke={`url(#${id('gold')})`} strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="32" cy="11.4" r="1.25" fill="#FCD34D" />
      <path d="M33.6 7.7a1.9 1.9 0 1 1-1.9-1.9 1.45 1.45 0 1 0 1.9 1.9z" fill="#FCD34D" />

      {/* ribbed melon dome */}
      <path d="M20.6 35.5C20 27.6 24.6 19.4 32 13.6c7.4 5.8 12 14 11.4 21.9z" fill={`url(#${id('dome')})`} stroke="#78350F" strokeWidth=".8" strokeLinejoin="round" />
      <g fill="none" stroke="#78350F" strokeOpacity=".55" strokeWidth=".8">
        <path d="M32 13.6v21.9" />
        <path d="M32 13.6c-3 5-4.6 13-4.2 21.9" /><path d="M32 13.6c3 5 4.6 13 4.2 21.9" />
        <path d="M32 13.6c-5.6 5-8 12.4-7.6 21.9" /><path d="M32 13.6c5.6 5 8 12.4 7.6 21.9" />
      </g>
      {/* drum with kufic-like band */}
      <rect x="22" y="35.4" width="20" height="5.4" rx=".6" fill={`url(#${id('gold')})`} stroke="#78350F" strokeWidth=".8" />
      <g fill="#1E293B">
        {[24, 27.4, 30.8, 34.2, 37.6].map((x) => <rect key={x} x={x} y="37" width="2.2" height="2.2" rx=".3" />)}
      </g>

      {/* open book / noma */}
      <path d="M32 44.2c-4.6-2.6-10.4-3-15.6-1.6v8.6c5.2-1.4 11-.9 15.6 1.8z" fill="#FAF6F0" stroke="#D97706" strokeWidth="1" strokeLinejoin="round" />
      <path d="M32 44.2c4.6-2.6 10.4-3 15.6-1.6v8.6c-5.2-1.4-11-.9-15.6 1.8z" fill="#F2EADD" stroke="#D97706" strokeWidth="1" strokeLinejoin="round" />
      <path d="M32 44.2V53" stroke="#B45309" strokeWidth="1" />
      {!simple && (
        <g stroke="#B45309" strokeOpacity=".55" strokeWidth=".7" strokeLinecap="round">
          <path d="M19.4 45.4c3.4-.6 6.9-.3 9.9 1" /><path d="M19.4 47.8c3.4-.6 6.9-.3 9.9 1" />
          <path d="M44.6 45.4c-3.4-.6-6.9-.3-9.9 1" /><path d="M44.6 47.8c-3.4-.6-6.9-.3-9.9 1" />
        </g>
      )}
      </g>
    </svg>
  );
}
