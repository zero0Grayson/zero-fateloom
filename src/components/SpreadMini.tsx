import type { CSSProperties } from 'react';
import type { Spread } from '../data/spreads';
import { computeSpreadGeometry } from '../lib/layout';

export function SpreadMini({
  spread,
  width = 96,
  height = 68,
  className = '',
}: {
  spread: Spread;
  width?: number;
  height?: number;
  className?: string;
}) {
  const geo = computeSpreadGeometry(spread, width, height, {
    padX: 2,
    padY: 2,
    maxCardW: 11,
    minCardW: 2.5,
  });

  return (
    <div className={`spread-mini ${className}`.trim()} style={{ width, height }} aria-hidden="true">
      {geo.slots.map(({ slot, cx, cy, rotated }) => {
        const style: CSSProperties = {
          left: cx,
          top: cy,
          width: geo.cardW,
          height: geo.cardH,
          transform: `translate(-50%, -50%)${rotated ? ' rotate(90deg)' : ''}`,
          zIndex: rotated ? 2 : 1,
        };
        return <span key={slot.id} className="spread-mini-slot" style={style} />;
      })}
    </div>
  );
}
