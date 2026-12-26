import type { SpreadCategory, SpreadDifficulty, Theme } from './data/spreads';

export type Phase =
  | 'closed'
  | 'drawer'
  | 'deckOut'
  | 'shuffling'
  | 'dealing'
  | 'stowing'
  | 'flip'
  | 'complete'
  | 'returning';

export interface DrawnCard {
  cardId: string;
  reversed: boolean;
  flipped: boolean;
  slotIndex: number;
}

export interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  time: number;
  /** 仅助手消息：来源（本地规则 / 真实模型 API）；旧存档没有这个字段。 */
  source?: 'local' | 'api';
}

export interface ReadingSession {
  version: 1;
  id: string;
  createdAt: number;
  startedAt: number;
  seed: number;
  started: boolean;
  question: string;
  theme: Theme;
  spreadId: string;
  deckOrder: string[];
  orientations: boolean[];
  drawn: DrawnCard[];
  phase: Phase;
  shuffled: boolean;
  cutDone: boolean;
  shuffleCount: number;
  cutCount: number;
  selectedSlot: number | null;
  chat: ChatMessage[];
  chatOpen: boolean;
  composeVariant: number;
}

export interface RecordCardSnapshot {
  cardId: string;
  nameZh: string;
  nameEn: string;
  numeral: string;
  suit: string;
  reversed: boolean;
  slotIndex: number;
  positionName: string;
  positionMeaning: string;
  keywords: string[];
  meaning: string;
}

export interface ReadingRecord {
  id: string;
  createdAt: number;
  completedAt: number;
  question: string;
  theme: string;
  spreadId: string;
  spreadName: string;
  spreadSubtitle: string;
  spreadCategory: SpreadCategory;
  spreadDifficulty: SpreadDifficulty;
  spreadCount: number;
  cards: RecordCardSnapshot[];
  chat: ChatMessage[];
  note: string;
  favorite: boolean;
}

export interface DecorationInstance {
  instanceId: string;
  assetId: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
  visible: boolean;
  zIndex: number;
}

export interface BackgroundChoice {
  kind: 'builtin' | 'custom';
  id: string;
  src?: string;
  name?: string;
}

export interface LayoutScheme {
  id: string;
  name: string;
  background: BackgroundChoice;
  decorations: DecorationInstance[];
  createdAt: number;
  updatedAt: number;
}

export interface CustomAsset {
  id: string;
  name: string;
  src: string;
  createdAt: number;
}

export interface LayoutStore {
  version: 1;
  activeSchemeId: string;
  schemes: LayoutScheme[];
  customAssets: CustomAsset[];
}

export interface AppSettings {
  motion: boolean;
  sound: boolean;
  music: boolean;
}

export interface CardFlight {
  dx: number;
  dy: number;
  rot: number;
  scale: number;
}
