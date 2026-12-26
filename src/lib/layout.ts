import { CARD_ASPECT, type Spread, type SpreadSlot } from '../data/spreads';

export interface SlotGeometry {
  slot: SpreadSlot;
  /** 牌位中心在舞台中的横坐标（像素） */
  cx: number;
  /** 牌位中心在舞台中的纵坐标（像素） */
  cy: number;
  rotated: boolean;
}

export interface SpreadGeometry {
  cardW: number;
  cardH: number;
  slots: SlotGeometry[];
}

export interface GeometryOptions {
  padX?: number;
  padY?: number;
  maxCardW?: number;
  minCardW?: number;
}

/**
 * 所有牌阵都由数据坐标驱动：
 * x 以“一张牌的宽度”为单位，y 以“一张牌的高度”为单位。
 * 这里统一算出卡牌尺寸与每个牌位的像素中心，供真实桌面、手册缩略图和桌面编辑器共用。
 */
export function computeSpreadGeometry(
  spread: Spread,
  width: number,
  height: number,
  options: GeometryOptions = {},
): SpreadGeometry {
  const { padX = 18, padY = 28, maxCardW = 200, minCardW = 18 } = options;
  if (width <= 0 || height <= 0) {
    return { cardW: 0, cardH: 0, slots: [] };
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const slot of spread.slots) {
    const cx = slot.x;
    const cy = slot.y * CARD_ASPECT;
    const rotated = slot.rotate === 90;
    const hx = rotated ? CARD_ASPECT / 2 : 0.5;
    const hy = rotated ? 0.5 : CARD_ASPECT / 2;
    minX = Math.min(minX, cx - hx);
    maxX = Math.max(maxX, cx + hx);
    minY = Math.min(minY, cy - hy);
    maxY = Math.max(maxY, cy + hy);
  }

  const unitW = maxX - minX;
  const unitH = maxY - minY;
  const fitW = Math.max(0, width - padX * 2) / unitW;
  const fitH = Math.max(0, height - padY * 2) / unitH;
  const cardW = Math.max(minCardW, Math.min(fitW, fitH, maxCardW));
  const cardH = cardW * CARD_ASPECT;
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;

  return {
    cardW,
    cardH,
    slots: spread.slots.map((slot) => ({
      slot,
      cx: width / 2 + (slot.x - midX) * cardW,
      cy: height / 2 + (slot.y * CARD_ASPECT - midY) * cardW,
      rotated: slot.rotate === 90,
    })),
  };
}
