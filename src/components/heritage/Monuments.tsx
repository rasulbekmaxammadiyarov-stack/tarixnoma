/*
 * Hand-drawn monument silhouettes for the four-continent heritage theme.
 * Each piece lives in a 300×240 box with the ground at y=230.
 *  - Asia:     Samarkand madrasa portal with ribbed dome and minarets
 *  - Europe:   Colosseum with three tiers of arches (ruined edge)
 *  - Africa:   Giza pyramids and the Sphinx
 *  - Americas: Maya stepped pyramid with temple and stairway
 */
type P = { fill?: string; light?: string; rim?: string };
const DEF = { fill: '#0E0B08', light: 'rgba(255,190,120,.55)', rim: 'rgba(245,158,11,.55)' };

export function Asia({ fill = DEF.fill, light = DEF.light, rim = DEF.rim }: P) {
  return (
    <g>
      {/* minarets */}
      {[44, 244].map((x) => (
        <g key={x}>
          <path d={`M${x} 230 L${x + 3} 78 H${x + 15} L${x + 18} 230 Z`} fill={fill} stroke={rim} strokeWidth="1" />
          <rect x={x - 3} y={70} width={24} height={9} rx={2} fill={fill} stroke={rim} strokeWidth="1" />
          <path d={`M${x + 1} 70 Q${x + 9} 52 ${x + 17} 70 Z`} fill={fill} stroke={rim} strokeWidth="1" />
          {[110, 150, 190].map((y) => <path key={y} d={`M${x + 3} ${y}h12`} stroke={rim} strokeOpacity=".6" />)}
        </g>
      ))}
      {/* drum + ribbed dome */}
      <rect x={116} y={70} width={68} height={34} fill={fill} stroke={rim} strokeWidth="1" />
      <path d="M110 72 C108 40 128 18 150 6 C172 18 192 40 190 72 Z" fill={fill} stroke={rim} strokeWidth="1.2" />
      <g stroke={rim} strokeOpacity=".55" fill="none">
        <path d="M150 6 V72" /><path d="M150 6 C140 24 134 46 133 72" /><path d="M150 6 C160 24 166 46 167 72" />
        <path d="M150 6 C130 24 120 46 120 72" /><path d="M150 6 C170 24 180 46 180 72" />
      </g>
      <path d="M150 6 V-6" stroke={rim} strokeWidth="1.5" />
      {/* pishtaq portal with pointed iwan arch */}
      <rect x={92} y={98} width={116} height={132} fill={fill} stroke={rim} strokeWidth="1.2" />
      <path d="M100 106 H200" stroke={rim} strokeOpacity=".6" />
      <path d="M124 230 V156 Q150 112 176 156 V230 Z" fill={light} />
      <path d="M131 230 V162 Q150 128 169 162 V230 Z" fill={fill} opacity=".55" />
      {/* side wings with small arches */}
      {[60, 212].map((x) => (
        <g key={x}>
          <rect x={x} y={150} width={30} height={80} fill={fill} stroke={rim} strokeWidth="1" />
          <path d={`M${x + 8} 230 V196 Q${x + 15} 182 ${x + 22} 196 V230 Z`} fill={light} opacity=".7" />
        </g>
      ))}
    </g>
  );
}

export function Europe({ fill = DEF.fill, light = DEF.light, rim = DEF.rim }: P) {
  const tiers = [{ y: 196, h: 32 }, { y: 154, h: 32 }, { y: 112, h: 32 }];
  return (
    <g>
      {/* outer wall with ruined right edge */}
      <path d="M16 230 V94 Q140 62 246 80 V96 H262 V118 H276 V140 H284 V230 Z" fill={fill} stroke={rim} strokeWidth="1.2" strokeLinejoin="round" />
      {/* attic band windows */}
      {Array.from({ length: 9 }, (_, i) => <rect key={i} x={30 + i * 24} y={90 - Math.sin((i / 8) * Math.PI) * 8} width={8} height={10} fill={light} opacity=".45" />)}
      {tiers.map(({ y, h }, ti) => (
        <g key={y}>
          <path d={`M16 ${y - 4} H${ti === 2 ? 262 : 284}`} stroke={rim} strokeOpacity=".7" />
          {Array.from({ length: 10 }, (_, i) => {
            const x = 26 + i * 25;
            if (ti === 2 && x > 240) return null;
            return <path key={i} d={`M${x} ${y + h} V${y + 9} A8 8 0 0 1 ${x + 16} ${y + 9} V${y + h} Z`} fill={light} opacity={0.4 + (i % 3) * 0.12} />;
          })}
        </g>
      ))}
      <path d="M16 230 H284" stroke={rim} />
    </g>
  );
}

export function Africa({ fill = DEF.fill, light = DEF.light, rim = DEF.rim }: P) {
  return (
    <g>
      {/* small pyramid behind */}
      <path d="M8 230 L84 146 L160 230 Z" fill={fill} stroke={rim} strokeWidth="1" />
      <path d="M84 146 L160 230 H112 Z" fill={light} opacity=".22" />
      {/* great pyramid */}
      <path d="M70 230 L176 84 L290 230 Z" fill={fill} stroke={rim} strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M176 84 L290 230 H200 Z" fill={light} opacity=".28" />
      {[120, 150, 180, 210].map((y) => <path key={y} d={`M${176 - (y - 84) * 0.73} ${y} H${176 + (y - 84) * 0.78}`} stroke={rim} strokeOpacity=".25" />)}
      {/* sphinx */}
      <path d="M126 230 V214 C130 206 150 204 176 205 L206 205 C208 196 214 190 222 190 C232 190 236 197 236 206 L240 214 V230 Z" fill={fill} stroke={rim} strokeWidth="1.1" />
      <path d="M214 194 L211 210 M230 194 L234 210" stroke={rim} strokeOpacity=".7" />
      <path d="M126 222 H112 V230" fill="none" stroke={rim} />
      {/* palm */}
      <path d="M28 230 C30 206 32 190 30 176" stroke={fill} strokeWidth="4" />
      <path d="M30 176 C20 170 12 172 6 178 M30 176 C40 168 50 170 56 176 M30 176 C28 164 22 158 14 158 M30 176 C34 164 42 160 50 162" stroke={fill} strokeWidth="3.5" fill="none" strokeLinecap="round" />
    </g>
  );
}

export function Americas({ fill = DEF.fill, light = DEF.light, rim = DEF.rim }: P) {
  const tiers = Array.from({ length: 6 }, (_, i) => ({ x: 26 + i * 18, w: 248 - i * 36, y: 208 - i * 22 }));
  return (
    <g>
      {tiers.map((t) => <rect key={t.y} x={t.x} y={t.y} width={t.w} height={22} fill={fill} stroke={rim} strokeWidth="1" />)}
      {tiers.map((t) => <path key={`f${t.y}`} d={`M${t.x + 4} ${t.y + 7} H${t.x + t.w - 4}`} stroke={rim} strokeOpacity=".3" />)}
      {/* stairway */}
      <path d="M136 230 V98 H164 V230 Z" fill={light} opacity=".35" />
      {Array.from({ length: 22 }, (_, i) => <path key={i} d={`M136 ${104 + i * 6} H164`} stroke={fill} strokeOpacity=".6" />)}
      {/* temple with roof comb */}
      <rect x={114} y={70} width={72} height={30} fill={fill} stroke={rim} strokeWidth="1.2" />
      <path d="M142 100 V84 H158 V100 Z" fill={light} opacity=".6" />
      <path d="M124 70 V50 H176 V70" fill={fill} stroke={rim} strokeWidth="1" />
      {[132, 146, 160].map((x) => <rect key={x} x={x} y={55} width={8} height={9} fill={light} opacity=".4" />)}
    </g>
  );
}

/** Sun / calendar-stone disc (Aztec-inspired geometry), used as a sky ornament. */
export function SunStone({ cx, cy, r, color = 'rgba(253,230,138,.5)' }: { cx: number; cy: number; r: number; color?: string }) {
  return (
    <g fill="none" stroke={color} strokeWidth="1">
      <circle cx={cx} cy={cy} r={r} /><circle cx={cx} cy={cy} r={r * 0.78} /><circle cx={cx} cy={cy} r={r * 0.42} />
      {Array.from({ length: 20 }, (_, i) => {
        const a = (i / 20) * Math.PI * 2;
        return <path key={i} d={`M${cx + Math.cos(a) * r * 0.78} ${cy + Math.sin(a) * r * 0.78} L${cx + Math.cos(a + 0.16) * r} ${cy + Math.sin(a + 0.16) * r}`} />;
      })}
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return <path key={`r${i}`} d={`M${cx + Math.cos(a) * r * 0.42} ${cy + Math.sin(a) * r * 0.42} L${cx + Math.cos(a) * r * 0.7} ${cy + Math.sin(a) * r * 0.7}`} />;
      })}
    </g>
  );
}

/** Four monuments side by side (viewBox 1200×240). */
export function Skyline({ className = '', fill, light, rim }: P & { className?: string }) {
  const p = { fill, light, rim };
  return (
    <svg viewBox="0 -12 1200 252" preserveAspectRatio="xMidYMax meet" className={className} aria-hidden="true">
      <g transform="translate(0 0)"><Asia {...p} /></g>
      <g transform="translate(300 0)"><Europe {...p} /></g>
      <g transform="translate(600 0)"><Africa {...p} /></g>
      <g transform="translate(900 0)"><Americas {...p} /></g>
      <path d="M0 230 H1200" stroke={rim ?? DEF.rim} strokeWidth="1.2" />
    </svg>
  );
}

/** Faint antique-map texture: graticule, coast-like curves and a compass rose. */
export function MapTexture({ className = '', color = 'rgba(245,158,11,.10)' }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      <g fill="none" stroke={color} strokeWidth="1">
        {Array.from({ length: 9 }, (_, i) => <path key={`v${i}`} d={`M${i * 100} 0 Q${i * 100 + 30} 250 ${i * 100} 500`} />)}
        {Array.from({ length: 6 }, (_, i) => <path key={`h${i}`} d={`M0 ${i * 100} Q400 ${i * 100 + 30} 800 ${i * 100}`} />)}
        <path d="M40 330 C120 300 150 360 230 340 S330 280 400 310 S520 380 600 350 S720 300 780 320" strokeDasharray="4 6" />
        <path d="M80 140 C150 120 200 170 270 150 S380 110 450 130" strokeDasharray="2 5" />
        <g transform="translate(680 110)">
          <circle r="48" /><circle r="36" />
          <path d="M0 -60 L8 0 L0 60 L-8 0 Z M-60 0 L0 -8 L60 0 L0 8 Z" />
          <path d="M-34 -34 L34 34 M34 -34 L-34 34" strokeDasharray="2 3" />
        </g>
      </g>
    </svg>
  );
}
