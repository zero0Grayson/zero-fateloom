import type { CSSProperties, KeyboardEvent } from 'react';
import type { Spread } from '../data/spreads';
import type { SavedSlotLayout } from '../data/savedSpreadLayouts';
import { TAROT_BY_ID } from '../data/tarot';
import { computeSpreadGeometry } from '../lib/layout';
import { useElementSize } from '../lib/useElementSize';
import type { CardFlight, DrawnCard } from '../types';
import { TarotCard } from './TarotCard';

interface SpreadStageProps {
  spread: Spread;
  drawn: DrawnCard[];
  selectedSlot: number | null;
  flights: Record<number, CardFlight>;
  interactive: boolean;
  /** 用户在布局编辑器里为当前场景 + 当前牌阵保存的单卡微调（可选） */
  customLayout?: SavedSlotLayout[];
  onSlotClick: (slotIndex: number) => void;
}

export function SpreadStage({
  spread,
  drawn,
  selectedSlot,
  flights,
  interactive,
  customLayout,
  onSlotClick,
}: SpreadStageProps) {
  const { ref, size } = useElementSize<HTMLDivElement>();
  const geo = computeSpreadGeometry(spread, size.width, size.height, {
    padX: size.width < 720 ? 10 : 20,
    padY: size.height < 440 ? 24 : 34,
    maxCardW: 204,
    minCardW: 28,
  });

  const saved =
    customLayout && customLayout.length === spread.slots.length
      ? [...customLayout].sort((a, b) => a.slotIndex - b.slotIndex)
      : null;
  const savedValid =
    saved &&
    saved.length === spread.slots.length &&
    new Set(saved.map((item) => item.slotIndex)).size === spread.slots.length &&
    saved.every((item) => item.slotIndex >= 0 && item.slotIndex < spread.slots.length);

  // 用户保存的微调按布局框百分比给出；渲染时若卡牌/标签刚好压到舞台边缘，按比例轻缩一点保证完整显示。
  let fittedSaved = savedValid ? saved! : null;
  if (fittedSaved && size.width > 0 && size.height > 0) {
    const marginX = 2;
    const marginY = Math.min(34, Math.max(24, size.height * 0.045));
    let maxX = 0;
    let maxY = 0;
    for (const item of fittedSaved) {
      const rotated = Math.abs((item.rot || 0) % 180) === 90;
      const w = item.sw * size.width;
      const h = item.sh * size.height;
      const hx = rotated ? h / 2 : w / 2;
      const hy = rotated ? w / 2 : h / 2;
      maxX = Math.max(maxX, Math.abs(item.dx * size.width) + hx);
      maxY = Math.max(maxY, Math.abs(item.dy * size.height) + hy);
    }
    const fit = Math.min(1, (size.width / 2 - marginX) / Math.max(1, maxX), (size.height / 2 - marginY) / Math.max(1, maxY));
    if (fit < 1 && fit > 0.6) {
      fittedSaved = fittedSaved.map((item) => ({
        ...item,
        dx: item.dx * fit,
        dy: item.dy * fit,
        sw: item.sw * fit,
        sh: item.sh * fit,
      }));
    }
  }

  const layoutSlots = fittedSaved
    ? fittedSaved.map((item) => {
        const slot = spread.slots[item.slotIndex];
        const rot = item.rot || 0;
        return {
          slot,
          cx: size.width / 2 + item.dx * size.width,
          cy: size.height / 2 + item.dy * size.height,
          cardW: item.sw * size.width,
          cardH: item.sh * size.height,
          rot,
          rotated: Math.abs(rot % 180) === 90,
        };
      })
    : geo.slots.map(({ slot, cx, cy, rotated }) => ({
        slot,
        cx,
        cy,
        cardW: geo.cardW,
        cardH: geo.cardH,
        rot: rotated ? 90 : 0,
        rotated,
      }));

  const refCard = layoutSlots[0];
  const refCardW = refCard ? refCard.cardW : geo.cardW;
  const refCardH = refCard ? refCard.cardH : geo.cardH;

  const cardBySlot = new Map<number, DrawnCard>();
  drawn.forEach((card) => cardBySlot.set(card.slotIndex, card));

  const compactLabels =
    (spread.id === 'moon' && refCardW > 0 && refCardW < 96) ||
    (spread.id === 'celtic' && refCardW > 0 && refCardW < 72);

  const stageStyle = {
    '--card-w': `${refCardW}px`,
    '--card-h': `${refCardH}px`,
  } as CSSProperties;

  return (
    <div
      ref={ref}
      className={`spread-stage ${spread.count >= 10 ? 'is-dense' : ''} ${spread.count >= 12 ? 'is-ultra-dense' : ''} ${
        compactLabels ? 'is-compact-labels' : ''
      }`}
      style={stageStyle}
      data-spread={spread.id}
      data-card-w={Math.round(refCardW)}
      data-card-h={Math.round(refCardH)}
      aria-label={`${spread.name}牌阵`}
    >
      {refCardW > 0 &&
        layoutSlots.map(({ slot, cx, cy, cardW, cardH, rot, rotated }) => {
          const drawnCard = cardBySlot.get(slot.index);
          const card = drawnCard ? TAROT_BY_ID[drawnCard.cardId] : null;
          const flight = drawnCard && card ? flights[slot.index] : undefined;
          const labelPos = slot.labelPos ?? 'top';
          const labelStyle: CSSProperties = {};
          if (labelPos === 'top') {
            labelStyle.bottom = cardH / 2 + (cardW < 74 ? 4 : 6);
          } else {
            labelStyle.top = (rotated ? cardW / 2 : cardH / 2) + (cardW < 74 ? 3 : 5);
          }

          const cardStyle: CSSProperties = {
            '--dx': `${flight?.dx ?? 0}px`,
            '--dy': `${flight?.dy ?? 0}px`,
            '--deal-rot': `${flight?.rot ?? -8}deg`,
            '--deal-scale': `${flight?.scale ?? 0.86}`,
            zIndex: rotated ? 6 : 2 + slot.index,
          } as CSSProperties;
          const anchorStyle = {
            left: cx,
            top: cy,
            '--card-w': `${cardW}px`,
            '--card-h': `${cardH}px`,
          } as CSSProperties;

          const handleKey = (event: KeyboardEvent<HTMLDivElement>) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              onSlotClick(slot.index);
            }
          };

          return (
            <div
              key={slot.id}
              className={`slot-anchor ${rotated ? 'is-rotated' : ''} ${
                drawnCard ? 'has-card' : 'is-empty'
              } ${drawnCard && drawnCard.flipped ? 'is-faceup' : ''}`}
              style={anchorStyle}
              data-slot-index={slot.index}
              data-slot-name={slot.name}
            >
              <div
                className="slot-anchor-point"
                data-slot-center={slot.index}
                aria-hidden="true"
              />
              {drawnCard && card ? (
                <div
                  className={`slot-card ${flight ? 'is-fresh' : ''}`}
                  style={cardStyle}
                  data-slot-card={slot.index}
                >
                  <div
                    className={`slot-spin ${rotated ? 'is-rotated' : ''}`}
                    style={!rotated && rot ? { transform: `rotate(${rot}deg)` } : undefined}
                  >
                    <TarotCard
                      card={card}
                      faceUp={drawnCard.flipped}
                      reversed={drawnCard.reversed}
                      selected={selectedSlot === slot.index && drawnCard.flipped}
                      interactive={interactive}
                      onClick={interactive ? () => onSlotClick(slot.index) : undefined}
                      onKeyDown={interactive ? handleKey : undefined}
                      label={
                        drawnCard.flipped
                          ? `第 ${slot.index + 1} 张，${slot.name}：${card.nameZh}${drawnCard.reversed ? '逆位' : '正位'}。点击查看牌义`
                          : `第 ${slot.index + 1} 张，${slot.name}：背面朝上。点击翻开`
                      }
                    />
                  </div>
                </div>
              ) : (
                <div className={`slot-ghost ${rotated ? 'is-rotated' : ''}`} aria-hidden="true">
                  <div className="slot-ghost-inner">
                    <span className="slot-ghost-num">{String(slot.index + 1).padStart(2, '0')}</span>
                    <span className="slot-ghost-diamond" />
                    <span className="slot-ghost-name">{slot.name}</span>
                  </div>
                </div>
              )}
              <div className={`slot-label slot-label--${labelPos}`} style={labelStyle}>
                <span className="slot-label-num">{slot.index + 1}</span>
                <span className="slot-label-name">{slot.name}</span>
              </div>
            </div>
          );
        })}
    </div>
  );
}
