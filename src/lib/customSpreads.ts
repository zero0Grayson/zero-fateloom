import { SPREADS, SPREAD_BY_ID, type Spread, type SpreadSlot } from '../data/spreads';

export const CUSTOM_SPREADS_KEY = 'fateloom.customspreads.v1';
export const MAX_CUSTOM_SPREAD_SLOTS = 12;
export const MAX_CUSTOM_SPREAD_NAME = 24;
export const CUSTOM_SPREAD_PREFIX = 'custom-spread-';

export interface CustomSpread extends Spread {
  category: '自定义';
  difficulty: '自定';
  createdAt: number;
  updatedAt: number;
}

function newCustomId(): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
  return `${CUSTOM_SPREAD_PREFIX}${random}`;
}

function num(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function makeCustomSpreadSlot(
  index: number,
  x: number,
  y: number,
  name = `牌位 ${index + 1}`,
  meaning = '',
  labelPos: 'top' | 'bottom' = 'top',
): SpreadSlot {
  return {
    id: `slot-${index}`,
    index,
    name: name.slice(0, 20) || `牌位 ${index + 1}`,
    meaning: meaning.slice(0, 180),
    x: Number(clamp(x, -7, 7).toFixed(2)),
    y: Number(clamp(y, -3.2, 3.2).toFixed(2)),
    labelPos,
  };
}

export function makeCustomSpreadDraft(name = ''): CustomSpread {
  const now = Date.now();
  return {
    id: newCustomId(),
    name,
    subtitle: '我自己的牌阵',
    category: '自定义',
    difficulty: '自定',
    count: 3,
    description: '我自己编排的牌阵。',
    guidance: '按你排好的顺序逐张翻开，结合每个牌位的注释来读。',
    slots: [
      makeCustomSpreadSlot(0, -1.3, 0, '牌位 1'),
      makeCustomSpreadSlot(1, 0, 0, '牌位 2'),
      makeCustomSpreadSlot(2, 1.3, 0, '牌位 3'),
    ],
    createdAt: now,
    updatedAt: now,
  };
}

/** 把草稿/存档整顿成合法自定义牌阵；没有名字或没有牌位时返回 null。 */
export function normalizeCustomSpread(input: unknown, fallbackCreatedAt = Date.now()): CustomSpread | null {
  if (!input || typeof input !== 'object') return null;
  const raw = input as Partial<CustomSpread>;
  const name = typeof raw.name === 'string' ? raw.name.trim().slice(0, MAX_CUSTOM_SPREAD_NAME) : '';
  if (!name) return null;
  const rawSlots = Array.isArray(raw.slots) ? raw.slots.slice(0, MAX_CUSTOM_SPREAD_SLOTS) : [];
  const slots: SpreadSlot[] = [];
  rawSlots.forEach((item, index) => {
    if (!item || typeof item !== 'object') return;
    const s = item as Partial<SpreadSlot>;
    const slotName = typeof s.name === 'string' ? s.name.trim().slice(0, 20) : '';
    const meaning = typeof s.meaning === 'string' ? s.meaning.trim().slice(0, 180) : '';
    const slot = makeCustomSpreadSlot(
      slots.length,
      num(s.x, (slots.length - 1) * 1.3),
      num(s.y, 0),
      slotName,
      meaning,
      s.labelPos === 'bottom' ? 'bottom' : 'top',
    );
    if (s.rotate === 90) slot.rotate = 90;
    slots.push(slot);
  });
  if (slots.length === 0) return null;
  const now = Date.now();
  const rawId = typeof raw.id === 'string' ? raw.id : '';
  const id = rawId.startsWith(CUSTOM_SPREAD_PREFIX) && !SPREAD_BY_ID[rawId] ? rawId : newCustomId();
  const createdAt = num(raw.createdAt, fallbackCreatedAt);
  return {
    id,
    name,
    subtitle: (typeof raw.subtitle === 'string' ? raw.subtitle.trim().slice(0, 40) : '') || '我自己的牌阵',
    category: '自定义',
    difficulty: '自定',
    count: slots.length,
    description:
      (typeof raw.description === 'string' ? raw.description.trim().slice(0, 160) : '') || '我自己编排的牌阵。',
    guidance:
      (typeof raw.guidance === 'string' ? raw.guidance.trim().slice(0, 180) : '') ||
      '按你排好的顺序逐张翻开，结合每个牌位的注释来读。',
    slots,
    createdAt,
    updatedAt: num(raw.updatedAt, now),
  };
}

function readStoredCustomSpreads(): CustomSpread[] {
  try {
    const raw = localStorage.getItem(CUSTOM_SPREADS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    const list = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray((parsed as { spreads?: unknown[] }).spreads)
        ? (parsed as { spreads: unknown[] }).spreads
        : [];
    const result: CustomSpread[] = [];
    const seen = new Set<string>();
    for (const item of list) {
      const normalized = normalizeCustomSpread(item);
      if (!normalized || seen.has(normalized.id)) continue;
      seen.add(normalized.id);
      result.push(normalized);
    }
    return result;
  } catch {
    return [];
  }
}

let cache: CustomSpread[] | null = null;

export function loadCustomSpreads(): CustomSpread[] {
  if (cache === null) cache = readStoredCustomSpreads();
  return cache;
}

export function refreshCustomSpreads(): CustomSpread[] {
  cache = readStoredCustomSpreads();
  return cache;
}

export function saveCustomSpreads(list: CustomSpread[]): boolean {
  try {
    localStorage.setItem(CUSTOM_SPREADS_KEY, JSON.stringify(list));
    cache = list;
    return true;
  } catch {
    return false;
  }
}

export function getAllSpreads(): Spread[] {
  return [...SPREADS, ...loadCustomSpreads()];
}

export function resolveSpread(id: string): Spread | undefined {
  if (SPREAD_BY_ID[id]) return SPREAD_BY_ID[id];
  return loadCustomSpreads().find((spread) => spread.id === id);
}
