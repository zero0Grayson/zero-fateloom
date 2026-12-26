import type { CSSProperties, ReactNode } from 'react';

export type IconName =
  | 'book'
  | 'history'
  | 'edit'
  | 'gear'
  | 'music'
  | 'spark'
  | 'close'
  | 'copy'
  | 'refresh'
  | 'send'
  | 'arrowUp'
  | 'arrowDown'
  | 'plus'
  | 'trash'
  | 'layerUp'
  | 'layerDown'
  | 'eye'
  | 'eyeOff'
  | 'heart'
  | 'search'
  | 'chevronLeft'
  | 'chevronRight'
  | 'check'
  | 'info'
  | 'image'
  | 'lock'
  | 'dice'
  | 'cut'
  | 'cards'
  | 'hand'
  | 'star'
  | 'wand';

export function Icon({
  name,
  className,
  style,
}: {
  name: IconName;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      className={className}
      style={style}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {iconPaths(name)}
    </svg>
  );
}

function iconPaths(name: IconName): ReactNode {
  switch (name) {
    case 'book':
      return (
        <>
          <path d="M12 6.2C10 4.6 7.2 4.2 4 5v13.4c3.2-.8 6-.4 8 1.2 2-1.6 4.8-2 8-1.2V5c-3.2-.8-6-.4-8 1.2Z" />
          <path d="M12 6.2v13.4M7 8.6c1.2-.2 2.2 0 3 .6M7 12c1.2-.2 2.2 0 3 .6M14 9.2c.8-.6 1.8-.8 3-.6M14 12.6c.8-.6 1.8-.8 3-.6" />
        </>
      );
    case 'history':
      return (
        <>
          <path d="M3.8 12a8.2 8.2 0 1 0 2.5-5.9L3.8 8.6" />
          <path d="M3.8 4.6v4h4M12 7.6V12l3.2 2" />
        </>
      );
    case 'edit':
      return (
        <>
          <path d="M4 20 14.8 9.2M13 7.4l3.6 3.6M16.4 5a2.5 2.5 0 0 1 3.5 3.5l-2.3 2.3-3.5-3.5L16.4 5Z" />
          <path d="M5 15.4 8.6 19M3.4 21h5.2" />
        </>
      );
    case 'gear':
      return (
        <>
          <circle cx="12" cy="12" r="3.1" />
          <path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7" />
          <circle cx="12" cy="12" r="6.5" strokeDasharray="1.4 2.6" />
        </>
      );
    case 'music':
      return (
        <>
          <path d="M9 18V5.8l10-2v11.6" />
          <path d="M9 9.4l10-2" />
          <ellipse cx="6.5" cy="18.2" rx="2.5" ry="2" />
          <ellipse cx="16.5" cy="15.6" rx="2.5" ry="2" />
        </>
      );
    case 'spark':
      return (
        <>
          <path d="M4 5.5h16v10.2H10.2L5.4 19v-3.3H4V5.5Z" />
          <path d="m12 8 .9 2 2 .9-2 .9-.9 2-.9-2-2-.9 2-.9.9-2Z" fill="currentColor" stroke="none" />
        </>
      );
    case 'close':
      return <path d="M6 6l12 12M18 6 6 18" />;
    case 'copy':
      return (
        <>
          <rect x="8.2" y="8.2" width="11" height="12" rx="1.6" />
          <path d="M5 15.6V5.6c0-1 .7-1.6 1.6-1.6h8.8" />
        </>
      );
    case 'refresh':
      return (
        <>
          <path d="M20 7.2v4.4h-4.4M4 16.8v-4.4h4.4" />
          <path d="M18.2 10.2A6.8 6.8 0 0 0 6.1 7.6M5.8 13.8a6.8 6.8 0 0 0 12.1 2.6" />
        </>
      );
    case 'send':
      return (
        <>
          <path d="M20.4 3.6 3.8 10.2l6.2 2.4 2.4 6.2 8-15.2Z" />
          <path d="m10 12.6 4.8-4.6" />
        </>
      );
    case 'arrowUp':
      return <path d="M12 19V5M6.2 10.8 12 5l5.8 5.8" />;
    case 'arrowDown':
      return <path d="M12 5v14M6.2 13.2 12 19l5.8-5.8" />;
    case 'plus':
      return <path d="M12 5v14M5 12h14" />;
    case 'trash':
      return (
        <>
          <path d="M4.5 7h15M9.2 7V4.6h5.6V7M6.4 7l.9 12.4h9.4L17.6 7M10 10.6v5.6M14 10.6v5.6" />
        </>
      );
    case 'layerUp':
      return <path d="M12 4.4 5 8.2l7 3.8 7-3.8-7-3.8ZM5.6 13 12 16.4 18.4 13M5.6 17.2 12 20.6l6.4-3.4" />;
    case 'layerDown':
      return <path d="M12 19.6 5 15.8l7-3.8 7 3.8-7 3.8ZM5.6 11 12 7.6 18.4 11M5.6 6.8 12 3.4l6.4 3.4" />;
    case 'eye':
      return (
        <>
          <path d="M2.4 12S6 5.8 12 5.8 21.6 12 21.6 12 18 18.2 12 18.2 2.4 12 2.4 12Z" />
          <circle cx="12" cy="12" r="3.1" />
        </>
      );
    case 'eyeOff':
      return (
        <>
          <path d="M4 4l16 16M9.6 6.4A9.4 9.4 0 0 1 12 6c6 0 9.6 6 9.6 6a16 16 0 0 1-2.5 3.3M6.2 7.4A15 15 0 0 0 2.4 12S6 18 12 18c1.4 0 2.7-.3 3.8-.8" />
        </>
      );
    case 'heart':
      return <path d="M12 20.2C5 15.6 2.8 12.6 3.8 8.8 4.6 6 8.6 4.8 12 8.2c3.4-3.4 7.4-2.2 8.2.6 1 3.8-1.2 6.8-8.2 11.4Z" />;
    case 'search':
      return (
        <>
          <circle cx="10.6" cy="10.6" r="6.3" />
          <path d="m15.4 15.4 4.8 4.8" />
        </>
      );
    case 'chevronLeft':
      return <path d="m14.6 5.8-6.2 6.2 6.2 6.2" />;
    case 'chevronRight':
      return <path d="m9.4 5.8 6.2 6.2-6.2 6.2" />;
    case 'check':
      return <path d="m4.6 12.4 4.8 4.8L19.4 6.8" />;
    case 'info':
      return (
        <>
          <circle cx="12" cy="12" r="8.6" />
          <path d="M12 10.8v5.4M12 7.4v.3" />
        </>
      );
    case 'image':
      return (
        <>
          <rect x="3.4" y="4.4" width="17.2" height="15.2" rx="1.8" />
          <circle cx="8.4" cy="9.4" r="1.7" />
          <path d="m4.6 17.4 4.8-4.6 3.4 3.1 2.8-2.7 3.8 3.6" />
        </>
      );
    case 'lock':
      return (
        <>
          <rect x="5" y="10.2" width="14" height="10" rx="2" />
          <path d="M8 10.2V7.6a4 4 0 0 1 8 0v2.6M12 14v2.6" />
        </>
      );
    case 'dice':
      return (
        <>
          <rect x="4.2" y="4.2" width="15.6" height="15.6" rx="3" />
          <circle cx="8.4" cy="8.4" r="1" fill="currentColor" stroke="none" />
          <circle cx="15.6" cy="8.4" r="1" fill="currentColor" stroke="none" />
          <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
          <circle cx="8.4" cy="15.6" r="1" fill="currentColor" stroke="none" />
          <circle cx="15.6" cy="15.6" r="1" fill="currentColor" stroke="none" />
        </>
      );
    case 'cut':
      return (
        <>
          <circle cx="6.2" cy="17.6" r="2.7" />
          <circle cx="17.8" cy="17.6" r="2.7" />
          <path d="M8.2 15.6 18.6 3.6M15.8 15.6 5.4 3.6" />
        </>
      );
    case 'cards':
      return (
        <>
          <rect x="7.4" y="3.8" width="10.4" height="15" rx="1.4" transform="rotate(8 12 11)" />
          <rect x="5.2" y="5.4" width="10.4" height="15" rx="1.4" transform="rotate(-7 10 13)" />
          <path d="m10.2 11.2.6 1.3 1.3.6-1.3.6-.6 1.3-.6-1.3-1.3-.6 1.3-.6.6-1.3Z" fill="currentColor" stroke="none" />
        </>
      );
    case 'hand':
      return (
        <>
          <path d="M8.2 12.2V5.4a1.5 1.5 0 0 1 3 0v5.4M11.2 10.8V4.6a1.5 1.5 0 0 1 3 0v6.2M14.2 10.8V5.8a1.5 1.5 0 0 1 3 0v6.8c0 4.2-2.6 7-6.4 7-2.6 0-4.6-1.4-6.2-4l-2-3.4a1.6 1.6 0 0 1 2.6-1.8l2 2.2" />
        </>
      );
    case 'star':
      return <path d="m12 3.4 2.6 5.4 5.9.8-4.3 4.2 1 5.9L12 17l-5.2 2.7 1-5.9-4.3-4.2 5.9-.8L12 3.4Z" />;
    case 'wand':
      return (
        <>
          <path d="M4.6 19.4 15 9" />
          <path d="m16.4 7.6 3-3" />
          <path d="M18 3.6v2M21.2 7h-2M19.8 5.2l1.5-1.5" />
          <path d="M6.4 14.6 5 13.2M9.2 17.4l1.4 1.4" />
        </>
      );
    default:
      return null;
  }
}

/**
 * 一套统一的线描象征图形，全部用 SVG 绘制。
 * 它们既用于占位牌面，也用于界面装饰，以后可整体替换为正式美术。
 */
export function Emblem({ name }: { name: string }) {
  switch (name) {
    case 'feather':
      return (
        <g>
          <path d="M78 14C50 20 28 42 22 82c28-1 56-20 56-68Z" fill="currentColor" fillOpacity=".12" />
          <path d="M16 88 66 28M56 32l-13-1M49 41l-13-1M42 51l-14-2M35 62l-11-1" />
        </g>
      );
    case 'wand':
      return (
        <g>
          <path d="M25 84 74 20" />
          <path d="M47 51c-11 1-15-8-8-15 7 4 10 9 8 15ZM57 38c4-11 14-12 19-4-5 6-11 7-19 4Z" fill="currentColor" fillOpacity=".14" />
          <path d="m76 12 2.4 6.2L85 21l-6.6 2.8L76 30l-2.4-6.2L67 21l6.6-2.8L76 12ZM34 70l1.6 4.2L40 76l-4.4 1.8L34 82l-1.6-4.2L28 76l4.4-1.8L34 70Z" fill="currentColor" stroke="none" />
        </g>
      );
    case 'moon':
      return (
        <g>
          <path d="M65 13A38 38 0 1 0 67 87 31 31 0 1 1 65 13Z" fill="currentColor" fillOpacity=".13" />
          <path d="m69 34 4.2 9.2 10 1.2-7.4 6.8 1.9 9.8L69 56.2 60.3 61l1.9-9.8-7.4-6.8 10-1.2L69 34Z" fill="currentColor" fillOpacity=".2" />
        </g>
      );
    case 'rose':
      return (
        <g>
          <path d="M50 48c-10 0-15-8-10-15 5-7 20-7 25 2 6 11-2 24-17 24-17 0-27-14-21-29 6-15 27-20 41-10" />
          <path d="M50 48c-5 0-8-4-5-8 3-4 10-3 12 2" />
          <path d="M50 58c0 14-2 22-7 30M45 74c-11-4-19-2-24 4 9 5 17 3 24-4ZM45 70c7-11 16-12 24-8-3 9-13 13-24 8Z" fill="currentColor" fillOpacity=".12" />
        </g>
      );
    case 'crown':
      return (
        <g>
          <path d="M18 75 14 30l20 18L50 17l16 31 20-18-4 45H18Z" fill="currentColor" fillOpacity=".12" />
          <path d="M22 84h56M22 70h56" />
          <circle cx="14" cy="27" r="3.5" fill="currentColor" />
          <circle cx="50" cy="14" r="3.5" fill="currentColor" />
          <circle cx="86" cy="27" r="3.5" fill="currentColor" />
        </g>
      );
    case 'key':
      return (
        <g>
          <circle cx="31" cy="31" r="15" />
          <circle cx="31" cy="31" r="6" fill="currentColor" fillOpacity=".14" />
          <path d="m42 42 38 38M64 64l8-8M73 73l8-8" />
        </g>
      );
    case 'heart':
      return (
        <g>
          <path d="M50 85C20 63 12 45 22 31c10-13 23-5 28 6 5-11 18-19 28-6 10 14 2 32-28 54Z" fill="currentColor" fillOpacity=".12" />
          <path d="M30 36c4-7 11-7 15-1" />
        </g>
      );
    case 'compass':
      return (
        <g>
          <circle cx="50" cy="50" r="36" />
          <circle cx="50" cy="50" r="28" strokeDasharray="1.6 5" />
          <path d="M50 10 57 43 90 50 57 57 50 90 43 57 10 50 43 43 50 10Z" fill="currentColor" fillOpacity=".12" />
          <path d="m50 26 5 19 19 5-19 5-5 19-5-19-19-5 19-5 5-19Z" />
          <circle cx="50" cy="50" r="4.5" fill="currentColor" />
        </g>
      );
    case 'flame':
      return (
        <g>
          <path d="M50 90c-18 0-28-13-27-29 1-12 9-19 13-31 2 10 7 15 11 17-1-15 7-31 14-39 4 16 23 31 24 53 0 16-14 29-35 29Z" fill="currentColor" fillOpacity=".14" />
          <path d="M50 82c-9 0-14-6-13-14 1-7 7-12 10-19 3 7 15 12 15 22 0 7-5 11-12 11Z" fill="currentColor" fillOpacity=".2" />
        </g>
      );
    case 'lantern':
      return (
        <g>
          <path d="M38 20a12 12 0 0 1 24 0M32 30h36M36 30l-3 8h34l-3-8M34 72h32l4-34H30l4 34ZM36 72l-2 8h32l-2-8M50 44c-6 7-7 12-3 16 4 2 9-1 10-6 0-4-3-7-7-10Z" fill="currentColor" fillOpacity=".12" />
          <path d="M20 48h8M72 48h8M22 62l7-2M78 62l-7-2" />
        </g>
      );
    case 'wheel':
      return (
        <g>
          <circle cx="50" cy="50" r="37" />
          <circle cx="50" cy="50" r="27" />
          <circle cx="50" cy="50" r="8" fill="currentColor" fillOpacity=".18" />
          <path d="M50 13v18M50 69v18M13 50h18M69 50h18M24 24l13 13M63 63l13 13M76 24 63 37M37 63 24 76M50 22l5 10M50 68l-5 10M22 50l10-5M68 50l10 5" />
          <circle cx="50" cy="50" r="32" strokeDasharray="2 6" />
        </g>
      );
    case 'scales':
      return (
        <g>
          <path d="M50 13v72M38 88h24M38 24h24M16 30h68" />
          <circle cx="50" cy="13" r="4" fill="currentColor" />
          <path d="M20 30 9 60h22L20 30ZM80 30 69 60h22L80 30Z" fill="currentColor" fillOpacity=".12" />
          <path d="M9 60a11 9 0 0 0 22 0M69 60a11 9 0 0 0 22 0" />
        </g>
      );
    case 'hourglass':
      return (
        <g>
          <path d="M25 14h50M25 86h50M31 14c0 26 14 31 19 36 5-5 19-10 19-36M69 86c0-26-14-31-19-36-5 5-19 10-19 36Z" fill="currentColor" fillOpacity=".08" />
          <path d="M34 20c20 1 32 1 32 0M35 80c8-1 22-1 30 0" />
          <circle cx="50" cy="52" r="1.8" fill="currentColor" stroke="none" />
          <circle cx="50" cy="66" r="1.8" fill="currentColor" stroke="none" />
          <circle cx="50" cy="74" r="1.8" fill="currentColor" stroke="none" />
        </g>
      );
    case 'scythe':
      return (
        <g>
          <path d="M27 88 61 22" />
          <path d="M31 52C44 23 68 12 91 17 73 22 58 38 48 61 42 59 36 56 31 52Z" fill="currentColor" fillOpacity=".14" />
          <path d="M35 42C52 26 69 19 91 17" />
        </g>
      );
    case 'cup':
      return (
        <g>
          <path d="M24 20h52c0 26-10 40-26 42-16-2-26-16-26-42Z" fill="currentColor" fillOpacity=".13" />
          <path d="M24 20h52M24 28c-11 1-12 14-2 19 3 2 7 2 11 0M76 28c11 1 12 14 2 19-3 2-7 2-11 0M50 62v22M34 86h32M38 80h24" />
          <circle cx="50" cy="34" r="5" fill="currentColor" fillOpacity=".22" />
        </g>
      );
    case 'mirror':
      return (
        <g>
          <ellipse cx="50" cy="43" rx="25" ry="31" fill="currentColor" fillOpacity=".1" />
          <ellipse cx="50" cy="43" rx="17" ry="23" />
          <path d="M50 74v12M39 88h22" />
          <path d="m50 28 2.6 6.8 7 1.2-5.2 5 1.4 7-5.8-3.4-5.8 3.4 1.4-7-5.2-5 7-1.2L50 28Z" fill="currentColor" stroke="none" />
        </g>
      );
    case 'tower':
      return (
        <g>
          <path d="M34 86V36h9V25h8v11h-6M59 25h8v11h9v50M28 86h44M44 86V68c0-4 3-7 7-7s7 3 7 7v18" fill="currentColor" fillOpacity=".1" />
          <path d="M79 10 66 34h9L58 58M80 16l-8 13" />
          <path d="M38 46h6M60 46h6M38 56h6M60 56h6" />
        </g>
      );
    case 'star':
      return (
        <g>
          <path d="M50 12 59.4 37.2 86.1 30 65.2 48 72.3 82.3 50 59 27.7 82.3 34.8 48 13.9 30 40.6 37.2 50 12Z" fill="currentColor" fillOpacity=".13" />
          <circle cx="50" cy="49" r="7" fill="currentColor" fillOpacity=".2" />
        </g>
      );
    case 'sun':
      return (
        <g>
          <circle cx="50" cy="50" r="18" fill="currentColor" fillOpacity=".18" />
          <circle cx="50" cy="50" r="27" />
          <path d="M50 8v12M50 80v12M8 50h12M80 50h12M20 20l8.5 8.5M71.5 71.5 80 80M80 20l-8.5 8.5M28.5 71.5 20 80" />
          <path d="M50 38c-5 4-5 10 0 15 5-5 5-11 0-15Z" fill="currentColor" />
        </g>
      );
    case 'eye':
      return (
        <g>
          <path d="M10 50c12-20 26-30 40-30s28 10 40 30c-12 20-26 30-40 30S22 70 10 50Z" fill="currentColor" fillOpacity=".08" />
          <circle cx="50" cy="50" r="15" />
          <circle cx="50" cy="50" r="5.5" fill="currentColor" />
          <path d="M50 10v7M50 83v7M27 16l4 7M73 16l-4 7M27 84l4-7M73 84l-4-7" />
        </g>
      );
    case 'world':
      return (
        <g>
          <circle cx="50" cy="50" r="33" fill="currentColor" fillOpacity=".08" />
          <ellipse cx="50" cy="50" rx="13" ry="33" />
          <ellipse cx="50" cy="50" rx="33" ry="13" />
          <path d="M50 8v84M17 50h66" strokeOpacity=".55" />
          <path d="M50 42c2 5 5 8 10 9-5 2-8 5-10 10-2-5-5-8-10-10 5-1 8-4 10-9Z" fill="currentColor" stroke="none" />
          <path d="M18 22c6 2 10 2 14 0M68 78c6 2 10 2 14 0" />
        </g>
      );
    case 'sword':
      return (
        <g>
          <path d="M50 8 61 26v40H39V26L50 8Z" fill="currentColor" fillOpacity=".13" />
          <path d="M50 8v58M28 68h44M50 70v16M42 90h16" />
          <circle cx="50" cy="90" r="3.6" fill="currentColor" />
        </g>
      );
    case 'pentacle':
      return (
        <g>
          <circle cx="50" cy="50" r="36" fill="currentColor" fillOpacity=".07" />
          <circle cx="50" cy="50" r="30" strokeDasharray="1.4 4" />
          <path d="M50 24 56.5 41.1 74.7 42 60.5 53.4 65.3 71 50 61 34.7 71 39.5 53.4 25.3 42 43.5 41.1 50 24Z" fill="currentColor" fillOpacity=".14" />
        </g>
      );
    default:
      return <circle cx="50" cy="50" r="30" />;
  }
}

export function EmblemSvg({ name, className }: { name: string; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 100 100"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <Emblem name={name} />
    </svg>
  );
}
