import { resolveSpread } from '../lib/customSpreads';
import type {
  AppSettings,
  BackgroundChoice,
  LayoutScheme,
  LayoutStore,
  ReadingRecord,
  ReadingSession,
} from '../types';
import { isValidSession, uid } from './ritual';

const KEYS = {
  active: 'fateloom.active.v1',
  history: 'fateloom.history.v1',
  layouts: 'fateloom.layouts.v1',
  settings: 'fateloom.settings.v1',
  favorites: 'fateloom.favorites.v1',
} as const;

export const BUILTIN_BACKGROUNDS: Array<{ id: string; name: string; mood: string }> = [
  { id: 'night-table', name: '星夜织桌', mood: '深蓝丝绒 · 古金织线' },
  { id: 'velvet-dusk', name: '暮红绒桌', mood: '酒红丝绒 · 暖烛光' },
  { id: 'moss-oracle', name: '苔绿秘桌', mood: '松石绿绒 · 森林气息' },
];

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function safeSet(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

const PHASE_SET = new Set(['closed', 'drawer', 'deckOut', 'shuffling', 'dealing', 'stowing', 'flip', 'complete', 'returning']);

export function loadActiveSession(): ReadingSession | null {
  const session = read<ReadingSession>(KEYS.active);
  if (!isValidSession(session)) return null;
  if (!session.started || session.phase === 'closed' || session.startedAt === undefined) return null;
  const spread = resolveSpread(session.spreadId);
  if (!spread) return null;
  if (session.drawn.length > spread.count) return null;
  if (session.deckOrder.length > 0 && session.deckOrder.length !== 78) return null;
  const validIds = new Set(session.deckOrder);
  if (session.drawn.some((card) => !validIds.has(card.cardId))) return null;
  if (session.drawn.some((card) => card.slotIndex < 0 || card.slotIndex >= spread.count)) return null;

  const rawPhase = String(session.phase);
  let phase = (PHASE_SET.has(rawPhase) ? rawPhase : 'flip') as ReadingSession['phase'];
  let deckOrder = [...session.deckOrder];
  let orientations = [...session.orientations];
  let drawn = session.drawn.map((card) => ({ ...card }));
  let shuffled = session.shuffled;
  let shuffleCount = session.shuffleCount;
  let cutCount = session.cutCount;
  let cutDone = session.cutDone;

  if (phase === 'returning') phase = 'complete';

  if (phase === 'shuffling' || phase === 'dealing' || phase === 'stowing') {
    // 刷新/关闭时牌序已确定：直接补齐为“所有牌都已发到牌位、牌堆已回盒”的稳定状态，不重新随机。
    if (deckOrder.length !== 78 || orientations.length !== 78) return null;
    drawn = Array.from({ length: spread.count }, (_, slotIndex) => ({
      cardId: deckOrder[slotIndex],
      reversed: orientations[slotIndex] ?? false,
      flipped: false,
      slotIndex,
    }));
    phase = 'flip';
    shuffled = true;
  } else if (rawPhase === 'shuffled' || rawPhase === 'cutting' || rawPhase === 'ready') {
    // 旧版本保存的洗牌/切牌中间态：返回“牌堆在桌面中央、尚未确定新抽牌结果”的稳定状态。
    deckOrder = [];
    orientations = [];
    drawn = [];
    shuffled = false;
    shuffleCount = 0;
    cutCount = 0;
    cutDone = false;
    phase = 'deckOut';
  } else if (phase === 'drawer' || phase === 'deckOut') {
    if (deckOrder.length > 0 || drawn.length > 0) return null;
  } else if (phase === 'flip' || phase === 'complete') {
    if (deckOrder.length !== 78 || orientations.length !== 78) return null;
    if (drawn.length === 0 && phase === 'flip') {
      // 旧版“抽牌中”存量状态：补齐尚未抽出的牌。
      drawn = Array.from({ length: spread.count }, (_, slotIndex) => ({
        cardId: deckOrder[slotIndex],
        reversed: orientations[slotIndex] ?? false,
        flipped: false,
        slotIndex,
      }));
    }
    if (drawn.length !== spread.count) return null;
    const allFlipped = drawn.every((card) => card.flipped);
    phase = allFlipped ? 'complete' : 'flip';
    shuffled = true;
  }

  const chosen = session.selectedSlot;
  return {
    ...session,
    phase,
    deckOrder,
    orientations,
    drawn,
    shuffled,
    shuffleCount,
    cutCount,
    cutDone,
    selectedSlot:
      chosen !== null && drawn.some((card) => card.slotIndex === chosen && card.flipped) ? chosen : null,
  };
}

export function saveActiveSession(session: ReadingSession | null): boolean {
  if (!session) {
    try {
      localStorage.removeItem(KEYS.active);
    } catch {
      // ignore
    }
    return true;
  }
  if (
    !session.started ||
    (session.phase === 'closed' &&
      session.drawn.length === 0 &&
      session.deckOrder.length === 0 &&
      session.chat.length === 0)
  ) {
    try {
      localStorage.removeItem(KEYS.active);
    } catch {
      // ignore
    }
    return true;
  }
  if (!session.started) return true;
  return safeSet(KEYS.active, session);
}

export function loadHistory(): ReadingRecord[] {
  const raw = read<ReadingRecord[]>(KEYS.history);
  return Array.isArray(raw) ? raw : [];
}

export function saveHistory(history: ReadingRecord[]): boolean {
  return safeSet(KEYS.history, history);
}

export function loadFavorites(): string[] {
  const raw = read<string[]>(KEYS.favorites);
  return Array.isArray(raw) ? raw : [];
}

export function saveFavorites(favorites: string[]): boolean {
  return safeSet(KEYS.favorites, favorites);
}

export function defaultScheme(): LayoutScheme {
  const now = Date.now();
  return {
    id: 'scheme-starloom',
    name: '星夜织桌',
    background: { kind: 'builtin', id: 'night-table' },
    decorations: [
      {
        instanceId: uid('deco'),
        assetId: 'deco_compass',
        x: 5.2,
        y: 43,
        scale: 0.72,
        rotation: -8,
        opacity: 0.86,
        visible: true,
        zIndex: 2,
      },
      {
        instanceId: uid('deco'),
        assetId: 'deco_feather',
        x: 3.6,
        y: 61,
        scale: 0.62,
        rotation: -26,
        opacity: 0.72,
        visible: true,
        zIndex: 1,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
}

export function loadLayouts(): LayoutStore {
  const raw = read<LayoutStore>(KEYS.layouts);
  if (!raw || raw.version !== 1 || !Array.isArray(raw.schemes) || raw.schemes.length === 0) {
    const scheme = defaultScheme();
    return {
      version: 1,
      activeSchemeId: scheme.id,
      schemes: [scheme],
      customAssets: [],
    };
  }
  const customAssets = Array.isArray(raw.customAssets) ? raw.customAssets : [];
  const activeExists = raw.schemes.some((scheme) => scheme.id === raw.activeSchemeId);
  return {
    version: 1,
    activeSchemeId: activeExists ? raw.activeSchemeId : raw.schemes[0].id,
    schemes: raw.schemes,
    customAssets,
  };
}

export function saveLayouts(store: LayoutStore): boolean {
  return safeSet(KEYS.layouts, store);
}

export function loadSettings(): AppSettings {
  const raw = read<AppSettings>(KEYS.settings);
  return { motion: raw?.motion !== false, sound: raw?.sound !== false, music: raw?.music !== false };
}

export function saveSettings(settings: AppSettings): boolean {
  return safeSet(KEYS.settings, settings);
}

export function activeScheme(store: LayoutStore): LayoutScheme {
  return store.schemes.find((scheme) => scheme.id === store.activeSchemeId) ?? store.schemes[0];
}

export function backgroundFor(choice: BackgroundChoice): string | null {
  if (choice.kind === 'custom' && choice.src) return choice.src;
  return BUILTIN_BACKGROUNDS.some((item) => item.id === choice.id) ? choice.id : 'night-table';
}
