import { ALL_CARD_IDS, TAROT_BY_ID } from '../data/tarot';
import { resolveSpread } from './customSpreads';
import { SPREAD_BY_ID } from '../data/spreads';
import type { ReadingRecord, ReadingSession, RecordCardSnapshot } from '../types';

export function uid(prefix = 'id'): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
  return `${prefix}-${random}`;
}

/** 可复现的伪随机数生成器：同一 seed 永远得到同一牌序。 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createSession(seed = Math.floor(Math.random() * 0xffffffff)): ReadingSession {
  const now = Date.now();
  return {
    version: 1,
    id: uid('reading'),
    createdAt: now,
    startedAt: now,
    seed,
    started: false,
    question: '',
    theme: '综合指引',
    spreadId: 'three',
    deckOrder: [],
    orientations: [],
    drawn: [],
    phase: 'closed',
    shuffled: false,
    cutDone: false,
    shuffleCount: 0,
    cutCount: 0,
    selectedSlot: null,
    chat: [],
    chatOpen: false,
    composeVariant: 0,
  };
}

/** 生成一套确定的牌序与正逆位；抽牌时只按这套数据取牌。 */
export function makeShuffledDeck(seed: number): { order: string[]; orientations: boolean[] } {
  const rng = mulberry32(seed);
  const order = [...ALL_CARD_IDS];
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const orientations = order.map(() => rng() < 0.5);
  return { order, orientations };
}

export function shuffleSession(session: ReadingSession): ReadingSession {
  const seed = (session.seed + Math.imul(session.shuffleCount + 1, 0x9e3779b1)) >>> 0;
  const { order, orientations } = makeShuffledDeck(seed);
  return {
    ...session,
    seed,
    deckOrder: order,
    orientations,
    shuffleCount: session.shuffleCount + 1,
    shuffled: true,
    cutDone: false,
  };
}

export function cutSession(session: ReadingSession): ReadingSession {
  const rng = mulberry32((session.seed + 0x51ed270b) >>> 0);
  const cut = 18 + Math.floor(rng() * 25);
  return {
    ...session,
    seed: (session.seed + Math.imul(session.cutCount + 1, 0x85ebca6b)) >>> 0,
    deckOrder: [...session.deckOrder.slice(cut), ...session.deckOrder.slice(0, cut)],
    orientations: [...session.orientations.slice(cut), ...session.orientations.slice(0, cut)],
    cutCount: session.cutCount + 1,
    cutDone: true,
  };
}

export function remainingCards(session: ReadingSession): number {
  if (session.deckOrder.length === 0) return ALL_CARD_IDS.length;
  return Math.max(0, session.deckOrder.length - session.drawn.length);
}

export function isAllFlipped(session: ReadingSession): boolean {
  const spread = resolveSpread(session.spreadId);
  if (!spread) return false;
  return session.drawn.length === spread.count && session.drawn.every((card) => card.flipped);
}

export function buildRecord(session: ReadingSession, completedAt = Date.now()): ReadingRecord {
  const spread = resolveSpread(session.spreadId) ?? SPREAD_BY_ID.three;
  const cards: RecordCardSnapshot[] = session.drawn.map((drawn) => {
    const card = TAROT_BY_ID[drawn.cardId];
    const slot = spread.slots[drawn.slotIndex];
    return {
      cardId: card.id,
      nameZh: card.nameZh,
      nameEn: card.nameEn,
      numeral: card.numeral,
      suit: card.suitName,
      reversed: drawn.reversed,
      slotIndex: drawn.slotIndex,
      positionName: slot.name,
      positionMeaning: slot.meaning,
      keywords: [...card.keywords],
      meaning: drawn.reversed ? card.reversed : card.upright,
    };
  });

  return {
    id: uid('record'),
    createdAt: session.startedAt,
    completedAt,
    question: session.question.trim() || '请为我指引此刻的方向',
    theme: session.theme,
    spreadId: spread.id,
    spreadName: spread.name,
    spreadSubtitle: spread.subtitle,
    spreadCategory: spread.category,
    spreadDifficulty: spread.difficulty,
    spreadCount: spread.count,
    cards,
    chat: session.chat.map((message) => ({ ...message })),
    note: '',
    favorite: false,
  };
}

export function isValidSession(value: unknown): value is ReadingSession {
  if (!value || typeof value !== 'object') return false;
  const session = value as Partial<ReadingSession>;
  return (
    session.version === 1 &&
    typeof session.id === 'string' &&
    typeof session.spreadId === 'string' &&
    Boolean(resolveSpread(session.spreadId)) &&
    Array.isArray(session.drawn) &&
    Array.isArray(session.deckOrder) &&
    Array.isArray(session.chat)
  );
}
