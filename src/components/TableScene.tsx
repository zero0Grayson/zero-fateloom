import { useId } from 'react';
import type { BackgroundChoice } from '../types';

interface Palette {
  wood0: string;
  wood1: string;
  wood2: string;
  cloth0: string;
  cloth1: string;
  cloth2: string;
  edge: string;
  accent: string;
  warm: string;
  cool: string;
}

const PALETTES: Record<string, Palette> = {
  'night-table': {
    wood0: '#0f0908',
    wood1: '#2a1611',
    wood2: '#4a291b',
    cloth0: '#152848',
    cloth1: '#0a162c',
    cloth2: '#2c142e',
    edge: '#090f1e',
    accent: '#e0bd78',
    warm: '#f0a95c',
    cool: '#5a79b0',
  },
  'velvet-dusk': {
    wood0: '#120a08',
    wood1: '#2e1811',
    wood2: '#4f2919',
    cloth0: '#4a1427',
    cloth1: '#250b17',
    cloth2: '#33101f',
    edge: '#16060e',
    accent: '#ecc586',
    warm: '#ffad63',
    cool: '#9a4d62',
  },
  'moss-oracle': {
    wood0: '#0b0d09',
    wood1: '#201b12',
    wood2: '#3f3420',
    cloth0: '#13342c',
    cloth1: '#081914',
    cloth2: '#172b20',
    edge: '#06100d',
    accent: '#dcc186',
    warm: '#e8b163',
    cool: '#4f937d',
  },
};

/** 桌面底层场景 + 桌布。交互物件（牌盒、牌堆、卡牌、可拖动装饰）全部在上层独立渲染。 */
export function TableScene({ background, motion }: { background: BackgroundChoice; motion: boolean }) {
  const raw = useId().replace(/[^a-zA-Z0-9]/g, '');
  if (background.kind === 'custom' && background.src) {
    return (
      <div className={`table-scene table-scene--custom ${motion ? 'has-motion' : 'no-motion'}`} aria-hidden="true">
        <img src={background.src} alt="" className="custom-bg-img" />
        <div className="table-scene-shade" />
      </div>
    );
  }

  const palette = PALETTES[background.id] ?? PALETTES['night-table'];
  return (
    <div className={`table-scene table-scene--${background.id} ${motion ? 'has-motion' : 'no-motion'}`} aria-hidden="true">
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id={`${raw}-wood`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={palette.wood0} />
            <stop offset=".45" stopColor={palette.wood1} />
            <stop offset="1" stopColor={palette.wood0} />
          </linearGradient>
          <linearGradient id={`${raw}-cloth`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={palette.cloth0} />
            <stop offset=".48" stopColor={palette.cloth1} />
            <stop offset=".82" stopColor={palette.cloth0} />
            <stop offset="1" stopColor={palette.cloth2} />
          </linearGradient>
          <radialGradient id={`${raw}-cloth-glow`} cx=".42" cy=".48" r=".62">
            <stop offset="0" stopColor={palette.cool} stopOpacity=".26" />
            <stop offset=".55" stopColor={palette.cloth0} stopOpacity=".08" />
            <stop offset="1" stopColor="#02040a" stopOpacity=".55" />
          </radialGradient>
          <radialGradient id={`${raw}-candle-glow`} cx=".5" cy=".5" r=".5">
            <stop offset="0" stopColor={palette.warm} stopOpacity=".5" />
            <stop offset=".35" stopColor={palette.warm} stopOpacity=".18" />
            <stop offset="1" stopColor={palette.warm} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${raw}-edge-shade`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#02040a" stopOpacity=".68" />
            <stop offset=".13" stopColor="#02040a" stopOpacity=".05" />
            <stop offset=".87" stopColor="#02040a" stopOpacity=".05" />
            <stop offset="1" stopColor="#02040a" stopOpacity=".68" />
          </linearGradient>
          <linearGradient id={`${raw}-bottom-shade`} x1="0" y1="0" x2="0" y2="1">
            <stop offset=".55" stopColor="#02040a" stopOpacity="0" />
            <stop offset="1" stopColor="#02040a" stopOpacity=".72" />
          </linearGradient>
          <pattern id={`${raw}-dots`} width="26" height="26" patternUnits="userSpaceOnUse">
            <circle cx="4" cy="4" r=".7" fill={palette.accent} opacity=".28" />
            <path d="M16 13 19 16 16 19 13 16Z" fill="none" stroke={palette.accent} strokeWidth=".4" opacity=".14" />
          </pattern>
          <pattern id={`${raw}-weave`} width="9" height="9" patternUnits="userSpaceOnUse">
            <path d="M0 4.5h9M4.5 0v9" stroke="#000" strokeWidth=".45" opacity=".18" />
          </pattern>
          <filter id={`${raw}-soft`} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="10" />
          </filter>
          <clipPath id={`${raw}-cloth-clip`}>
            <path d="M166 64 1434 64 1556 852 44 852Z" />
          </clipPath>
        </defs>

        {/* 胡桃木桌面 */}
        <rect width="1600" height="900" fill={`url(#${raw}-wood)`} />
        <g fill="none" stroke="#c08b5c" opacity=".12">
          <path d="M0 86 C220 72 360 110 590 88M20 214 C190 190 300 228 430 210M0 512 C180 486 300 534 470 500M1150 760 C1320 730 1460 774 1600 748" strokeWidth="1.3" />
          <path d="M0 132 C160 120 250 148 410 128M30 590 C170 566 270 602 390 582M1180 92 C1320 80 1480 108 1600 86M1240 666 C1380 644 1500 680 1600 662" strokeWidth=".8" />
          <path d="M0 28 C280 14 480 44 720 26M900 874 C1140 850 1350 886 1600 858" strokeWidth=".7" />
        </g>
        <g fill="none" stroke="#0a0605" opacity=".45">
          <path d="M0 300 C120 286 200 310 300 296M20 742 C140 720 236 752 350 734M1280 230 C1400 214 1500 242 1600 226M1330 556 C1420 542 1520 566 1600 550" strokeWidth="2.2" />
        </g>

        {/* 桌布 */}
        <g clipPath={`url(#${raw}-cloth-clip)`}>
          <path d="M166 64 1434 64 1556 852 44 852Z" fill={`url(#${raw}-cloth)`} />
          <path d="M166 64 1434 64 1556 852 44 852Z" fill={`url(#${raw}-dots)`} />
          <path d="M166 64 1434 64 1556 852 44 852Z" fill={`url(#${raw}-weave)`} />
          <path d="M166 64 1434 64 1556 852 44 852Z" fill={`url(#${raw}-cloth-glow)`} />

          {/* 中央星盘暗纹 */}
          <g transform="translate(800 432)" fill="none" stroke={palette.accent} opacity=".14">
            <circle r="312" strokeWidth="1.3" />
            <circle r="286" strokeWidth=".6" strokeDasharray="2 11" />
            <circle r="208" strokeWidth=".8" opacity=".65" />
            <circle r="118" strokeWidth=".7" opacity=".55" />
            {Array.from({ length: 24 }, (_, i) => {
              const a = (i * Math.PI * 2) / 24;
              const inner = i % 2 === 0 ? 220 : 236;
              const outer = i % 2 === 0 ? 306 : 286;
              return (
                <line
                  key={i}
                  x1={Math.cos(a) * inner}
                  y1={Math.sin(a) * inner * 0.82}
                  x2={Math.cos(a) * outer}
                  y2={Math.sin(a) * outer * 0.82}
                  strokeWidth={i % 2 === 0 ? '1' : '.5'}
                />
              );
            })}
            <path d="M0 -248 46 -46 248 0 46 46 0 248 -46 46 -248 0 -46 -46 0 -248Z" strokeWidth="1" />
            <path d="M0 -166 30 -31 166 0 30 31 0 166 -30 31 -166 0 -30 -31 0 -166Z" strokeWidth=".6" opacity=".7" />
          </g>

          {/* 星座小纹样 */}
          <g fill="none" stroke={palette.accent} opacity=".24">
            <path d="M260 212 330 164 402 196 474 150 540 214 430 258 260 212M330 164 430 258 402 196 540 214" strokeWidth=".8" />
            <path d="M1138 160 1216 118 1286 168 1354 128 1390 204 1276 242 1138 160M1216 118 1276 242 1286 168 1390 204" strokeWidth=".8" />
            <path d="M118 658 196 612 256 660 330 624 372 698 246 730 118 658M196 612 246 730 256 660 372 698" strokeWidth=".7" opacity=".8" />
            <path d="M1138 690 1226 644 1292 690 1368 636 1432 694 1322 756 1138 690M1226 644 1322 756 1292 690 1432 694" strokeWidth=".7" opacity=".8" />
          </g>
          <g fill={palette.accent} opacity=".55">
            {[
              [260, 212, 2.4], [330, 164, 2], [402, 196, 2.2], [474, 150, 1.8], [540, 214, 2.3], [430, 258, 1.8],
              [1138, 160, 2.3], [1216, 118, 2], [1286, 168, 2.2], [1354, 128, 1.8], [1390, 204, 2.2], [1276, 242, 1.8],
              [196, 612, 1.7], [256, 660, 1.5], [330, 624, 1.5], [372, 698, 1.6],
              [1226, 644, 1.6], [1292, 690, 1.5], [1368, 636, 1.5], [1432, 694, 1.6],
            ].map(([x, y, r], i) => (
              <circle key={i} cx={x} cy={y} r={r} />
            ))}
          </g>

          {/* 金线织边 */}
          <g fill="none" stroke={palette.accent} strokeLinecap="round">
            <path d="M192 92 1408 92 1518 824 84 824Z" strokeWidth="2" opacity=".62" />
            <path d="M202 102 1398 102 1504 814 98 814Z" strokeWidth=".7" opacity=".46" />
            <path d="M210 112 1390 112 1492 804 110 804Z" strokeWidth=".55" opacity=".3" strokeDasharray="3 9" />
          </g>
          {/* 四角卷草纹 */}
          <g fill="none" stroke={palette.accent} strokeLinecap="round" opacity=".58">
            {[
              [192, 92, 1, 1],
              [1408, 92, -1, 1],
              [1518, 824, -1, -1],
              [84, 824, 1, -1],
            ].map(([x, y, sx, sy], i) => (
              <g key={i} transform={`translate(${x} ${y}) scale(${sx} ${sy})`}>
                <path d="M0 92C0 42 42 0 92 0M22 92C22 54 54 22 92 22M0 66C22 66 38 50 38 32 38 22 26 20 22 28 20 34 26 38 30 34" strokeWidth="1.7" />
                <path d="M38 38C52 38 62 48 62 62M48 48 56 40M54 54 64 52" strokeWidth="1.1" />
                <path d="M10 78 18 86 10 94 2 86Z" fill={palette.accent} opacity=".7" />
                <circle cx="92" cy="0" r="3" fill={palette.accent} />
                <circle cx="0" cy="92" r="3" fill={palette.accent} />
              </g>
            ))}
          </g>

          {/* 左侧暖烛光晕 */}
          <ellipse cx="150" cy="520" rx="440" ry="430" fill={`url(#${raw}-candle-glow)`} className={motion ? 'candle-breath' : undefined} />
          <ellipse cx="1450" cy="540" rx="360" ry="360" fill={`url(#${raw}-candle-glow)`} opacity=".6" />
        </g>

        {/* 桌布边缘的柔和投影 */}
        <path d="M166 64 44 852M1434 64 1556 852" stroke="#010204" strokeWidth="10" opacity=".35" filter={`url(#${raw}-soft)`} />

        {/* 木桌上的烛台与星盘（背景装饰，不可交互） */}
        <g transform="translate(66 402)" className={motion ? 'candle-flicker' : undefined}>
          <ellipse cx="8" cy="168" rx="90" ry="36" fill="#000" opacity=".4" filter={`url(#${raw}-soft)`} />
          <path d="M-26 168h68l-9 12h-50Z" fill="#3a2a18" stroke={palette.accent} strokeWidth=".8" />
          <path d="M4 104h8v56H4Z" fill="#4a3620" />
          <path d="M-6 104c0-8 24-8 24 0v9H-6Z" fill="#5a4227" />
          <path d="M-5 104v-42c0-4 18-4 18 0v42Z" fill="#d8c198" opacity=".82" />
          <path d="M0 62c-10-12-7-27 5-41 2 11 11 17 9 29-1 9-6 14-14 12Z" fill={palette.warm} />
          <path d="M1 60c-4-6-3-13 3-20 1 6 6 10 4 16-1 3-4 5-7 4Z" fill="#fff1c0" />
          <ellipse cx="4" cy="36" rx="50" ry="66" fill={`url(#${raw}-candle-glow)`} opacity=".55" />
        </g>
        <g transform="translate(1518 300)" opacity=".6">
          <circle r="42" fill="none" stroke={palette.accent} strokeWidth="1" opacity=".5" />
          <circle r="31" fill="none" stroke={palette.accent} strokeWidth=".5" strokeDasharray="1.5 6" />
          <path d="M0 -32 7 -8 32 0 7 8 0 32 -7 8 -32 0 -7 -8Z" fill="none" stroke={palette.accent} strokeWidth=".9" />
          <circle r="3.5" fill={palette.accent} />
        </g>

        {/* 整体明暗氛围 */}
        <rect width="1600" height="900" fill={`url(#${raw}-edge-shade)`} />
        <rect width="1600" height="900" fill={`url(#${raw}-bottom-shade)`} />
      </svg>
    </div>
  );
}
