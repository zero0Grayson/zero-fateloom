import { useId, type CSSProperties, type KeyboardEvent } from 'react';
import type { TarotCard as TarotCardData } from '../data/tarot';
import { Emblem } from './Art';
import { useDecks } from './DeckProvider';

export function CardBackSvg({ className }: { className?: string }) {
  const rawId = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <svg
      className={className}
      viewBox="0 0 140 240"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${rawId}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#071225" />
          <stop offset=".52" stopColor="#122540" />
          <stop offset="1" stopColor="#2a1228" />
        </linearGradient>
        <radialGradient id={`${rawId}-glow`} cx=".5" cy=".46" r=".48">
          <stop offset="0" stopColor="#e9c77a" stopOpacity=".45" />
          <stop offset=".55" stopColor="#b78b4f" stopOpacity=".12" />
          <stop offset="1" stopColor="#0a1324" stopOpacity="0" />
        </radialGradient>
        <pattern id={`${rawId}-specks`} width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="4" r=".55" fill="#f4dca6" opacity=".55" />
          <circle cx="15" cy="9" r=".4" fill="#f4dca6" opacity=".4" />
          <circle cx="9" cy="17" r=".5" fill="#f4dca6" opacity=".5" />
          <circle cx="19" cy="20" r=".35" fill="#f4dca6" opacity=".35" />
        </pattern>
      </defs>
      <rect width="140" height="240" fill={`url(#${rawId}-bg)`} />
      <rect width="140" height="240" fill={`url(#${rawId}-specks)`} />
      <rect x="4.5" y="4.5" width="131" height="231" rx="2" fill="none" stroke="#d9b66f" strokeWidth="1.5" />
      <rect x="8.5" y="8.5" width="123" height="223" rx="1" fill="none" stroke="#d9b66f" strokeWidth=".55" opacity=".7" />
      <rect x="11" y="11" width="118" height="218" fill="none" stroke="#a7824e" strokeWidth=".45" strokeDasharray="1.5 3.5" opacity=".7" />

      {/* 四角织纹 */}
      <g fill="none" stroke="#e3c17a" strokeWidth=".9" strokeLinecap="round">
        <path d="M9 34V16c0-4 3-7 7-7h18M9 25V19c0-6 4-10 10-10h6M14 14c4 0 8 3 8 8" />
        <path d="M131 34V16c0-4-3-7-7-7h-18M131 25V19c0-6-3-10-9-10h-7M126 14c-4 0-8 3-8 8" />
        <path d="M9 206v18c0 4 3 7 7 7h18M9 215v6c0 6 4 10 10 10h6M14 226c4 0 8-3 8-8" />
        <path d="M131 206v18c0 4-3 7-7 7h-18M131 215v6c0 6-3 10-9 10h-7M126 226c-4 0-8-3-8-8" />
      </g>

      {/* 中央织机星盘 */}
      <circle cx="70" cy="120" r="52" fill={`url(#${rawId}-glow)`} />
      <g fill="none" stroke="#e0bd76" strokeLinecap="round">
        <circle cx="70" cy="120" r="41" strokeWidth="1" />
        <circle cx="70" cy="120" r="37.5" strokeWidth=".55" strokeDasharray="1.4 3.4" />
        <circle cx="70" cy="120" r="24" strokeWidth=".8" />
        <circle cx="70" cy="120" r="18" strokeWidth=".5" opacity=".75" />
        {Array.from({ length: 16 }, (_, i) => {
          const angle = (i * Math.PI * 2) / 16;
          const long = i % 2 === 0;
          const r1 = 26;
          const r2 = long ? 35 : 31;
          return (
            <line
              key={i}
              x1={70 + Math.cos(angle) * r1}
              y1={120 + Math.sin(angle) * r1}
              x2={70 + Math.cos(angle) * r2}
              y2={120 + Math.sin(angle) * r2}
              strokeWidth={long ? '.95' : '.55'}
              opacity={long ? '.95' : '.6'}
            />
          );
        })}
        <path
          d="M70 88 78 112 102 120 78 128 70 152 62 128 38 120 62 112 70 88Z"
          fill="#e3c17a"
          fillOpacity=".13"
          strokeWidth=".9"
        />
        <path d="M70 96 75 115 94 120 75 125 70 144 65 125 46 120 65 115 70 96Z" strokeWidth=".55" opacity=".8" />
      </g>
      {/* 中央月与星 */}
      <path
        d="M75 106a15 15 0 1 0 7 26 12.5 12.5 0 1 1-7-26Z"
        fill="#f0d391"
        fillOpacity=".92"
      />
      <path
        d="m80 114 1.9 4.2 4.5.6-3.4 3.1.9 4.4-3.9-2.3-4 2.3.9-4.4-3.3-3.1 4.5-.6L80 114Z"
        fill="#fff0c7"
      />

      {/* 上下星饰 */}
      <g fill="none" stroke="#e3c17a" strokeWidth=".8">
        <path d="M70 32 77 43 70 54 63 43 70 32Z" fill="#e3c17a" fillOpacity=".14" />
        <circle cx="70" cy="43" r="2.2" fill="#f3d999" stroke="none" />
        <path d="M70 186 77 197 70 208 63 197 70 186Z" fill="#e3c17a" fillOpacity=".14" />
        <circle cx="70" cy="197" r="2.2" fill="#f3d999" stroke="none" />
        <path d="M40 62c5-4 10-6 16-6M100 62c-5-4-10-6-16-6M40 178c5 4 10 6 16 6M100 178c-5 4-10 6-16 6" opacity=".7" />
        <path d="M22 62v116M118 62v116" strokeWidth=".5" strokeDasharray="1 5" opacity=".75" />
        <path d="M36 46l4 4-4 4-4-4 4-4ZM104 46l4 4-4 4-4-4 4-4ZM36 182l4 4-4 4-4-4 4-4ZM104 182l4 4-4 4-4-4 4-4Z" fill="#e3c17a" fillOpacity=".5" />
      </g>
    </svg>
  );
}

const PIP_POSITIONS: Record<number, Array<[number, number, number]>> = {
  1: [[50, 50, 0.62]],
  2: [[36, 50, 0.3], [64, 50, 0.3]],
  3: [[50, 29, 0.28], [31, 69, 0.28], [69, 69, 0.28]],
  4: [[32, 33, 0.28], [68, 33, 0.28], [32, 67, 0.28], [68, 67, 0.28]],
  5: [[30, 31, 0.26], [70, 31, 0.26], [50, 50, 0.26], [30, 69, 0.26], [70, 69, 0.26]],
  6: [[34, 26, 0.24], [66, 26, 0.24], [34, 50, 0.24], [66, 50, 0.24], [34, 74, 0.24], [66, 74, 0.24]],
  7: [[34, 23, 0.22], [66, 23, 0.22], [34, 46, 0.22], [66, 46, 0.22], [50, 59, 0.23], [34, 77, 0.22], [66, 77, 0.22]],
  8: [[34, 21, 0.21], [66, 21, 0.21], [34, 40, 0.21], [66, 40, 0.21], [34, 59, 0.21], [66, 59, 0.21], [34, 78, 0.21], [66, 78, 0.21]],
  9: [
    [28, 25, 0.2], [50, 25, 0.2], [72, 25, 0.2],
    [28, 50, 0.2], [50, 50, 0.2], [72, 50, 0.2],
    [28, 75, 0.2], [50, 75, 0.2], [72, 75, 0.2],
  ],
  10: [[30, 20, 0.19], [70, 20, 0.19], [30, 40, 0.19], [70, 40, 0.19], [30, 60, 0.19], [70, 60, 0.19], [30, 80, 0.19], [70, 80, 0.19]],
};

function suitEmblem(card: TarotCardData): string {
  if (card.suit === 'wands') return 'wand';
  if (card.suit === 'cups') return 'cup';
  if (card.suit === 'swords') return 'sword';
  return 'pentacle';
}

function cardTone(card: TarotCardData): number {
  if (card.suit === 'major') {
    const index = Number(card.id.split('-')[1] ?? 0);
    return [0, 4, 3, 2][index % 4];
  }
  return { wands: 4, cups: 1, swords: 0, pentacles: 3, major: 0 }[card.suit];
}

function CardArt({ card }: { card: TarotCardData }) {
  const tone = cardTone(card);
  const isMajor = card.suit === 'major';
  const isCourt = card.rank === 'page' || card.rank === 'knight' || card.rank === 'queen' || card.rank === 'king';
  const isNumber = typeof card.rank === 'number';
  const suit = suitEmblem(card);
  const numeral = card.rank === 'page' ? '侍从' : card.rank === 'knight' ? '骑士' : card.rank === 'queen' ? '王后' : card.rank === 'king' ? '国王' : '';

  if (isMajor) {
    return (
      <div className="tc-scene" data-tone={tone} data-kind="major">
        <span className="tc-halo" />
        <span className="tc-moon tc-moon--a" />
        <span className="tc-moon tc-moon--b" />
        <svg className="tc-emblem-hero" viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="50" cy="50" r="39" strokeWidth=".8" strokeDasharray="1.5 4.2" opacity=".85" />
          <circle cx="50" cy="50" r="33" strokeWidth=".55" opacity=".55" />
          <Emblem name={card.emblem} />
        </svg>
        <span className="tc-fleuron tc-fleuron--top">◆</span>
        <span className="tc-fleuron tc-fleuron--bottom">◆</span>
      </div>
    );
  }

  if (isCourt) {
    return (
      <div className="tc-scene" data-tone={tone} data-kind="court">
        <span className="tc-halo" />
        <span className="tc-arch" />
        <svg className="tc-emblem-court" viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <g transform="translate(35 7) scale(.3)">
            <Emblem name="crown" />
          </g>
          <path d="M24 42h8M68 42h8M21 50h11M68 50h11" strokeWidth="1.1" strokeDasharray="1.5 3" opacity=".7" />
          <circle cx="50" cy="58" r="28" fill="currentColor" fillOpacity=".06" />
          <g transform="translate(26 34) scale(.48)">
            <Emblem name={suit} />
          </g>
          <circle cx="50" cy="88" r="2.2" fill="currentColor" stroke="none" />
          <circle cx="40" cy="88" r="1" fill="currentColor" stroke="none" />
          <circle cx="60" cy="88" r="1" fill="currentColor" stroke="none" />
        </svg>
        <span className="tc-court-word">{numeral}</span>
        <span className="tc-fleuron tc-fleuron--top">◆</span>
      </div>
    );
  }

  if (isNumber && card.rank === 1) {
    return (
      <div className="tc-scene" data-tone={tone} data-kind="ace">
        <span className="tc-halo" />
        <svg className="tc-emblem-hero" viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i * Math.PI) / 6;
            return (
              <line
                key={i}
                x1={50 + Math.cos(a) * 38}
                y1={50 + Math.sin(a) * 38}
                x2={50 + Math.cos(a) * (i % 2 === 0 ? 48 : 44)}
                y2={50 + Math.sin(a) * (i % 2 === 0 ? 48 : 44)}
                strokeWidth={i % 2 === 0 ? '.9' : '.55'}
                opacity=".8"
              />
            );
          })}
          <circle cx="50" cy="50" r="35" strokeWidth=".7" strokeDasharray="1.4 4" />
          <g transform="translate(20 22) scale(.6)">
            <Emblem name={suit} />
          </g>
        </svg>
        <span className="tc-fleuron tc-fleuron--top">◆</span>
        <span className="tc-fleuron tc-fleuron--bottom">◆</span>
      </div>
    );
  }

  const positions = isNumber ? PIP_POSITIONS[card.rank as number] : PIP_POSITIONS[4];
  return (
    <div className="tc-scene" data-tone={tone} data-kind="pip">
      <span className="tc-halo" />
      <svg className="tc-pips" viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M50 9 57 17 50 25 43 17 50 9Z" fill="currentColor" fillOpacity=".14" strokeWidth="1" />
        <path d="M50 75 57 83 50 91 43 83 50 75Z" fill="currentColor" fillOpacity=".14" strokeWidth="1" />
        {positions.map(([x, y, s], i) => (
          <g key={i} transform={`translate(${x - 50 * s} ${y - 50 * s}) scale(${s})`}>
            <Emblem name={suit} />
          </g>
        ))}
      </svg>
    </div>
  );
}

export interface TarotCardProps {
  card: TarotCardData;
  faceUp: boolean;
  reversed?: boolean;
  selected?: boolean;
  className?: string;
  style?: CSSProperties;
  onClick?: () => void;
  onKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void;
  label?: string;
  decorative?: boolean;
  interactive?: boolean;
}

export function TarotCard({
  card,
  faceUp,
  reversed = false,
  selected = false,
  className = '',
  style,
  onClick,
  onKeyDown,
  label,
  decorative = false,
  interactive = false,
}: TarotCardProps) {
  const canInteract = Boolean(onClick) || interactive;
  const { activeDeck } = useDecks();
  const customFace = faceUp ? activeDeck.faces?.[card.id] : undefined;
  return (
    <div
      className={`tc ${faceUp ? 'is-up' : 'is-down'} ${selected ? 'is-selected' : ''} ${className}`.trim()}
      style={style}
      data-card-id={card.id}
      data-face={faceUp ? 'up' : 'down'}
      data-reversed={reversed ? 'true' : 'false'}
      role={canInteract && !decorative ? 'button' : undefined}
      tabIndex={canInteract && !decorative ? 0 : undefined}
      aria-label={label ?? (faceUp ? `${card.nameZh}${reversed ? '（逆位）' : '（正位）'}` : '背面朝上的塔罗牌')}
      aria-pressed={selected || undefined}
      aria-hidden={decorative || undefined}
      onClick={onClick}
      onKeyDown={onKeyDown}
    >
      <div className="tc-inner">
        <div className="tc-face tc-front">
          <div className={`tc-front-inner ${reversed ? 'is-reversed' : ''}`}>
            {customFace ? (
              <img
                className="tc-face-img"
                src={customFace}
                alt={`${card.nameZh}${reversed ? '（逆位）' : '（正位）'}`}
                draggable={false}
              />
            ) : (
              <div className="tc-frame">
                <div className="tc-numeral">{card.numeral}</div>
                <CardArt card={card} />
                <div className="tc-nameplate">
                  <span className="tc-name-zh">{card.nameZh}</span>
                  <span className="tc-name-en">{card.nameEn}</span>
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="tc-face tc-back">
          <img className="tc-back-img" src={activeDeck.backSrc} alt="" draggable={false} />
        </div>
      </div>
    </div>
  );
}
