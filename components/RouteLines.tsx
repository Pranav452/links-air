/**
 * Decorative hero background: faint grid, glow and great-circle-style routes converging on a destination hub.
 * Pure SVG, server-rendered; the highlighted Links route draws once (skipped with reduced motion).
 */
const HUB = { x: 742, y: 318 };
const ORIGINS = [
  { code: 'DEL', x: 1046, y: 238 },
  { code: 'BOM', x: 1012, y: 352 },
  { code: 'MAA', x: 1066, y: 432 },
  { code: 'DXB', x: 924, y: 352 },
  { code: 'DOH', x: 900, y: 300 },
  { code: 'IST', x: 836, y: 236 },
  { code: 'PVG', x: 1176, y: 186 },
  { code: 'HKG', x: 1156, y: 296 },
  { code: 'JFK', x: 96, y: 186 },
  { code: 'GRU', x: 236, y: 548 },
  { code: 'ADD', x: 872, y: 486 },
];

const arc = (x: number, y: number, lift = 0.32) => {
  const mx = (x + HUB.x) / 2, my = (y + HUB.y) / 2;
  const d = Math.hypot(x - HUB.x, y - HUB.y);
  return `M${x} ${y} Q${mx} ${my - d * lift} ${HUB.x} ${HUB.y}`;
};

export function RouteLines({ className = '' }: { className?: string }) {
  return (
    <svg className={`pointer-events-none select-none ${className}`} viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice" aria-hidden focusable="false">
      <defs>
        <pattern id="rl-grid" width="48" height="48" patternUnits="userSpaceOnUse">
          <path d="M48 0H0V48" fill="none" stroke="#FFFFFF" strokeOpacity=".045" />
        </pattern>
        <radialGradient id="rl-glow" cx="62%" cy="52%" r="55%">
          <stop offset="0" stopColor="#6C7BD0" stopOpacity=".38" />
          <stop offset=".55" stopColor="#2D3688" stopOpacity=".18" />
          <stop offset="1" stopColor="#0F1542" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="rl-fade" x1="0" x2="1">
          <stop offset="0" stopColor="#0F1542" stopOpacity=".92" />
          <stop offset=".45" stopColor="#0F1542" stopOpacity=".35" />
          <stop offset="1" stopColor="#0F1542" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="1200" height="600" fill="url(#rl-glow)" />
      <rect width="1200" height="600" fill="url(#rl-grid)" />
      {/* globe curvature */}
      <g fill="none" stroke="#FFFFFF" strokeOpacity=".05">
        <ellipse cx="742" cy="900" rx="900" ry="640" />
        <ellipse cx="742" cy="980" rx="1100" ry="640" />
        <ellipse cx="742" cy="1060" rx="1300" ry="640" />
      </g>
      {/* routes */}
      <g fill="none" stroke="#B9C2EA" strokeOpacity=".28" strokeWidth="1.2" strokeDasharray="2 6" strokeLinecap="round">
        {ORIGINS.map(o => <path key={o.code} d={arc(o.x, o.y)} />)}
      </g>
      <path d={arc(1012, 352, 0.42)} fill="none" stroke="#F0625C" strokeWidth="2" strokeLinecap="round" className="draw" style={{ ['--len' as string]: 420 }} />
      <path d={arc(1176, 186, 0.36)} fill="none" stroke="#B9C2EA" strokeOpacity=".55" strokeWidth="1.4" strokeLinecap="round" className="draw" style={{ ['--len' as string]: 560, animationDelay: '.5s' }} />
      {/* origin dots + codes */}
      <g className="board" fontSize="13" fontWeight="600" letterSpacing="1.5" fill="#B9C2EA">
        {ORIGINS.map(o => (
          <g key={o.code} opacity=".7">
            <circle cx={o.x} cy={o.y} r="3" fill="#B9C2EA" />
            <text x={o.x + 8} y={o.y + 4} fillOpacity=".75">{o.code}</text>
          </g>
        ))}
      </g>
      {/* destination hub */}
      <circle cx={HUB.x} cy={HUB.y} r="18" fill="#D33A35" fillOpacity=".12" />
      <circle cx={HUB.x} cy={HUB.y} r="10" fill="none" stroke="#F0625C" strokeOpacity=".6" />
      <circle cx={HUB.x} cy={HUB.y} r="5" fill="#F0625C" />
      <text x={HUB.x - 10} y={HUB.y + 38} className="board" fontSize="14" fontWeight="700" letterSpacing="3" fill="#FFFFFF" fillOpacity=".8">LINKS</text>
      {/* keep the left (text) side calm */}
      <rect width="1200" height="600" fill="url(#rl-fade)" />
    </svg>
  );
}
