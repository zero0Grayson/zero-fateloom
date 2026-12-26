import { useId, type ReactNode } from 'react';

export interface DecorItem {
  id: string;
  name: string;
  hint: string;
}

export const DECOR_ITEMS: DecorItem[] = [
  { id: 'deco_compass', name: '黄铜星盘', hint: '洞察与方向' },
  { id: 'deco_feather', name: '渡鸦羽毛', hint: '书写与讯息' },
  { id: 'deco_candle', name: '长明烛台', hint: '温暖与守候' },
  { id: 'deco_crystal', name: '澄澈水晶', hint: '清晰与直觉' },
  { id: 'deco_moon', name: '弦月挂饰', hint: '梦境与周期' },
  { id: 'deco_rose', name: '干玫瑰花', hint: '爱与记忆' },
  { id: 'deco_key', name: '旧铜钥匙', hint: '秘密与开启' },
  { id: 'deco_hourglass', name: '流沙沙漏', hint: '时间与耐心' },
];

export const DECOR_BY_ID: Record<string, DecorItem> = Object.fromEntries(
  DECOR_ITEMS.map((item) => [item.id, item]),
);

/** 内置装饰物的占位矢量美术：透明底、统一光源与材质。 */
export function DecorArt({ assetId, className }: { assetId: string; className?: string }) {
  const raw = useId().replace(/[^a-zA-Z0-9]/g, '');
  const gold = `url(#${raw}-gold)`;
  const brass = `url(#${raw}-brass)`;

  const commonDefs = (
    <defs>
      <linearGradient id={`${raw}-gold`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff0c0" />
        <stop offset=".42" stopColor="#d9b36a" />
        <stop offset=".75" stopColor="#9a7138" />
        <stop offset="1" stopColor="#e1bd78" />
      </linearGradient>
      <linearGradient id={`${raw}-brass`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#b98a4d" />
        <stop offset=".5" stopColor="#6d4a26" />
        <stop offset="1" stopColor="#2e1d10" />
      </linearGradient>
      <radialGradient id={`${raw}-glow`} cx=".5" cy=".5" r=".5">
        <stop offset="0" stopColor="#ffd58c" stopOpacity=".75" />
        <stop offset=".45" stopColor="#e49a4c" stopOpacity=".25" />
        <stop offset="1" stopColor="#e49a4c" stopOpacity="0" />
      </radialGradient>
      <linearGradient id={`${raw}-glass`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#d4ecff" stopOpacity=".95" />
        <stop offset=".35" stopColor="#7fb1d8" stopOpacity=".72" />
        <stop offset=".7" stopColor="#3c5f8c" stopOpacity=".62" />
        <stop offset="1" stopColor="#c2a7ee" stopOpacity=".8" />
      </linearGradient>
      <linearGradient id={`${raw}-rose`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#e88994" />
        <stop offset=".45" stopColor="#9c2d44" />
        <stop offset="1" stopColor="#4a1122" />
      </linearGradient>
      <linearGradient id={`${raw}-feather`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#52617f" />
        <stop offset=".45" stopColor="#1b2338" />
        <stop offset="1" stopColor="#0a0d18" />
      </linearGradient>
      <filter id={`${raw}-shadow`} x="-30%" y="-30%" width="160%" height="160%">
        <feDropShadow dx="2" dy="5" stdDeviation="4" floodColor="#000" floodOpacity=".5" />
      </filter>
    </defs>
  );

  return (
    <svg className={className} viewBox="0 0 120 120" fill="none" aria-hidden="true">
      {commonDefs}
      {renderDecor(assetId, { gold, brass, raw, id: (name: string) => `url(#${raw}-${name})` })}
    </svg>
  );
}

interface Paint {
  gold: string;
  brass: string;
  raw: string;
  id: (name: string) => string;
}

function renderDecor(assetId: string, p: Paint): ReactNode {
  const { gold, brass, id } = p;
  switch (assetId) {
    case 'deco_compass':
      return (
        <g filter={id('shadow')}>
          <ellipse cx="60" cy="105" rx="34" ry="7" fill="#000" opacity=".35" />
          <circle cx="60" cy="55" r="40" fill="#0d1528" stroke={gold} strokeWidth="3.5" />
          <circle cx="60" cy="55" r="34" fill="none" stroke={gold} strokeWidth="1.2" strokeDasharray="1.6 4.4" />
          <circle cx="60" cy="55" r="27" fill="#131d35" stroke="#b18a52" strokeWidth=".9" />
          <path d="M60 20 67 48 95 55 67 62 60 90 53 62 25 55 53 48 60 20Z" fill={gold} stroke="#2a1b0e" strokeWidth=".9" />
          <path d="M60 20 67 48 60 55 53 48 60 20ZM95 55 67 62 60 55 67 48 95 55Z" fill="#fff0c0" opacity=".5" />
          <path d="m60 42 5 8 9 5-9 5-5 8-5-8-9-5 9-5 5-8Z" fill="#1b1208" />
          <circle cx="60" cy="55" r="3.6" fill="#ffe5a6" stroke="#3e2911" strokeWidth=".8" />
          <path d="M60 11v6M60 93v6M16 55h8M96 55h8" stroke={gold} strokeWidth="2" strokeLinecap="round" />
          <circle cx="60" cy="8" r="2.4" fill="#ffd98f" />
          <path d="M88 99 97 95M93 101l4-2" stroke={gold} strokeWidth="1.8" strokeLinecap="round" opacity=".7" />
        </g>
      );
    case 'deco_feather':
      return (
        <g filter={id('shadow')}>
          <path d="M30 108C34 76 55 35 93 12c6 22-10 66-46 82-6 3-11 8-17 14Z" fill={id('feather')} stroke="#b89a6e" strokeWidth="1" />
          <path d="M25 112C45 78 68 42 93 12" stroke={gold} strokeWidth="2.2" strokeLinecap="round" />
          <g stroke={gold} strokeWidth=".7" opacity=".55">
            <path d="M49 75 36 67M55 65 39 55M62 54 48 42M69 43 58 31M77 33 69 22M44 84 38 82M52 70 44 64M60 59 51 50M67 48 58 37M74 38 66 28" />
            <path d="M54 68 69 72M61 57 76 59M68 46 82 46M75 36 86 35M45 80 57 86" />
          </g>
          <path d="M36 96c12-8 23-12 37-14" stroke="#9fc1dd" strokeWidth=".8" strokeLinecap="round" opacity=".5" />
          <circle cx="24" cy="100" r="2.2" fill="#e8c37b" />
          <circle cx="33" cy="108" r="1.5" fill="#e8c37b" opacity=".7" />
        </g>
      );
    case 'deco_candle':
      return (
        <g filter={id('shadow')}>
          <ellipse cx="60" cy="36" rx="36" ry="34" fill={id('glow')} className="deco-glow" />
          <ellipse cx="60" cy="106" rx="30" ry="6" fill="#000" opacity=".35" />
          <path d="M38 104h44l-7 8H45Z" fill={brass} stroke={gold} strokeWidth="1.2" />
          <path d="M55 78h10v24H55Z" fill={brass} stroke={gold} strokeWidth="1" />
          <path d="M42 70c0-6 36-6 36 0v10H42Z" fill={brass} stroke={gold} strokeWidth="1.2" />
          <path d="M42 80c6 7 30 7 36 0" stroke={gold} strokeWidth="1.2" />
          <path d="M63 46c22 0 22 22 0 24" stroke={gold} strokeWidth="3" strokeLinecap="round" fill="none" />
          <path d="M46 70V38c0-4 28-4 28 0v32Z" fill="#e7d2a6" />
          <path d="M46 42c8 3 20 3 28 0M46 68c8 3 20 3 28 0" stroke="#b89e6e" strokeWidth="1.2" />
          <path d="M46 44c0-3 5-5 7-9" stroke="#fff3d2" strokeWidth="2" strokeLinecap="round" opacity=".6" />
          <path d="M60 36c-9-10-6-22 4-31 2 9 9 14 8 23-1 6-6 10-12 8Z" fill="#ffc168" />
          <path d="M60 35c-4-5-2-11 2-16 1 5 5 8 4 12-1 3-3 5-6 4Z" fill="#fff3c4" />
          <circle cx="60" cy="12" r="2" fill="#ffe5a3" opacity=".8" />
        </g>
      );
    case 'deco_crystal':
      return (
        <g filter={id('shadow')}>
          <ellipse cx="60" cy="106" rx="32" ry="7" fill="#000" opacity=".35" />
          <path d="M38 104h44l-6 6H44Z" fill={brass} stroke={gold} strokeWidth="1.2" />
          <path d="M47 104c0-6 4-10 5-14h16c1 4 5 8 5 14Z" fill={brass} stroke={gold} strokeWidth="1" />
          <circle cx="60" cy="58" r="33" fill={id('glass')} stroke="#d9efff" strokeWidth="1.5" />
          <path d="M38 72c8 10 28 12 42-2" stroke="#f4fbff" strokeWidth="1.2" opacity=".55" fill="none" />
          <path d="M40 40c8-7 18-8 28-3-8 4-17 8-24 18-4-4-5-10-4-15Z" fill="#fff" opacity=".4" />
          <path d="m60 46 7 9 8 1-6 7 2 9-9-4-8 5 2-10-7-6 9-3 2-8Z" fill="#f0d68f" opacity=".8" />
          <circle cx="59" cy="59" r="20" fill="none" stroke="#f5db9e" strokeWidth=".8" strokeDasharray="1.5 5" opacity=".7" />
          <g fill="#fff3c0" opacity=".8">
            <circle cx="34" cy="32" r="1.6" />
            <circle cx="88" cy="42" r="1.2" />
            <circle cx="82" cy="24" r=".9" />
          </g>
        </g>
      );
    case 'deco_moon':
      return (
        <g filter={id('shadow')}>
          <path d="M60 5v12" stroke={gold} strokeWidth="2" strokeLinecap="round" />
          <circle cx="60" cy="8" r="3" fill="none" stroke={gold} strokeWidth="1.8" />
          <path d="M37 26C56 30 76 30 86 20c-2 28-16 49-36 58-13-8-21-29-13-52Z" fill={gold} stroke="#5b3d1b" strokeWidth="1" />
          <path d="M61 25c15 4 29 2 37-9 1 4 1 7 0 11-8 9-22 12-37 6Z" fill={gold} />
          <path d="M50 62c3 9 8 15 14 18M57 44c2 5 6 9 11 11" stroke="#3a250d" strokeWidth="1" strokeLinecap="round" opacity=".5" />
          <path d="m70 42 4.2 9.2 10 1.2-7.4 6.8 1.9 9.8-8.7-4.9-8.7 4.9 1.9-9.8-7.4-6.8 10-1.2L70 42Z" fill="#fff0c0" stroke="#5b3d1b" strokeWidth=".8" />
          <path d="m40 48 2 4 4 2-4 2-2 4-2-4-4-2 4-2 2-4Z" fill="#f6d992" opacity=".85" />
          <circle cx="60" cy="78" r="26" fill="none" stroke={gold} strokeWidth=".7" strokeDasharray="1.5 6" opacity=".55" />
        </g>
      );
    case 'deco_rose':
      return (
        <g filter={id('shadow')}>
          <path d="M58 66c4 14 6 26 0 40" stroke="#52633c" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M56 82c-12-6-22-2-28 6 11 5 21 3 28-6ZM58 94c10-8 21-8 30-2-7 8-18 10-30 2Z" fill="#5c6c42" stroke="#a8b687" strokeWidth=".8" />
          <path d="M40 64c-10 0-16-8-13-17 4-9 19-12 29-8 2-10 15-19 25-13 8-9 23-4 24 8 5 9-3 22-16 25 2 11-10 20-22 16-8 9-23 4-27-8Z" fill={id('rose')} stroke="#d78693" strokeWidth=".9" />
          <path d="M52 62c-7-2-10-9-5-14 5-6 16-6 21 0M62 54c-3-5 1-10 7-11 8-2 15 4 14 11M44 52c3-7 11-11 19-8M77 56c5-2 10-7 10-13M57 66c4 3 10 3 15 0" stroke="#f3b1b7" strokeWidth="1.2" strokeLinecap="round" opacity=".7" />
          <path d="M73 40c4 5 12 8 20 9" stroke="#ffd0d2" strokeWidth=".8" strokeLinecap="round" opacity=".55" />
        </g>
      );
    case 'deco_key':
      return (
        <g filter={id('shadow')} transform="rotate(-24 60 60)">
          <circle cx="38" cy="38" r="18" fill="none" stroke={gold} strokeWidth="6" />
          <circle cx="38" cy="38" r="18" fill="none" stroke="#5a3a1a" strokeWidth="1.2" />
          <circle cx="38" cy="38" r="9" fill="none" stroke={gold} strokeWidth="2.4" />
          <path d="M50 50 105 105" stroke={gold} strokeWidth="6" strokeLinecap="round" />
          <path d="M52 52 104 104" stroke="#6a461e" strokeWidth="1" strokeLinecap="round" opacity=".75" />
          <path d="M82 86 92 76M91 95 101 85" stroke={gold} strokeWidth="6" strokeLinecap="round" />
          <path d="M30 28c4-6 13-8 18-2" stroke="#fff3cc" strokeWidth="1.4" strokeLinecap="round" opacity=".65" />
          <circle cx="72" cy="72" r="2.6" fill="#75431e" />
        </g>
      );
    case 'deco_hourglass':
      return (
        <g filter={id('shadow')}>
          <ellipse cx="60" cy="108" rx="34" ry="6" fill="#000" opacity=".35" />
          <path d="M34 14h52M34 104h52" stroke={gold} strokeWidth="5" strokeLinecap="round" />
          <path d="M34 12c0 6 5 8 8 11M86 12c0 6-5 8-8 11M34 106c0-6 5-8 8-11M86 106c0-6-5-8-8-11" stroke="#6c4a22" strokeWidth="1" />
          <path d="M40 20c0 26 11 33 20 40 9-7 20-14 20-40Z" fill={id('glass')} opacity=".55" />
          <path d="M40 100c0-26 11-33 20-40 9 7 20 14 20 40Z" fill={id('glass')} opacity=".55" />
          <path d="M42 20h36v5c0 11-6 20-18 27-12-7-18-16-18-27Z" fill="#e8c980" opacity=".78" />
          <path d="M60 63c8 6 15 17 17 31H43c2-14 9-25 17-31Z" fill="#e8c980" opacity=".82" />
          <path d="M60 60v5" stroke="#ffe8ae" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M42 20c0 26 11 33 19 42 8-9 19-16 19-42M42 100c0-26 11-33 19-42 8 9 19 16 19 42" stroke={gold} strokeWidth="1.6" fill="none" />
          <g fill="#fff0c0" opacity=".7">
            <circle cx="52" cy="30" r=".9" />
            <circle cx="67" cy="40" r=".8" />
            <circle cx="58" cy="78" r=".8" />
          </g>
        </g>
      );
    default:
      return <circle cx="60" cy="60" r="36" stroke={gold} strokeWidth="2" />;
  }
}
