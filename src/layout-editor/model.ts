import { ALL_CARD_IDS, TAROT_BY_ID, type SuitKey } from '../data/tarot';
import { SPREAD_BY_ID, SPREADS, type SpreadCategory } from '../data/spreads';
import { computeSpreadGeometry } from '../lib/layout';

/* ------------------------------------------------------------------ */
/* 页面布局编辑器 · 数据模型（仅开发讨论用，不在正式游戏界面露出入口）        */
/* ------------------------------------------------------------------ */

export type SceneId = 'cover' | 'table' | 'ai';
export const SCENE_IDS: SceneId[] = ['cover', 'table', 'ai'];
export const SCENE_LABEL: Record<SceneId, string> = {
  cover: '封面',
  table: '主牌桌',
  ai: 'AI 打开',
};

export type ElementKind =
  | 'text'
  | 'button'
  | 'mascot'
  | 'guide'
  | 'card'
  | 'cardbox'
  | 'spread'
  | 'panel'
  | 'decor';

export const KIND_LABEL: Record<ElementKind, string> = {
  text: '文字 / 标题',
  button: '按钮',
  mascot: '引路人',
  guide: '引路人 + 气泡',
  card: '单张牌（牌背/牌面）',
  cardbox: '牌盒',
  spread: '牌阵（整组 / 单卡）',
  panel: '面板（问题条 / 托盘 / AI）',
  decor: '桌面装饰',
};

export type PanelVariant = 'question' | 'nav' | 'tray' | 'hint' | 'ai';
export type DeckBackKey = 'i' | 'ii';

/**
 * 整组牌阵里保存的自定义单卡布局：拆开调整后再合并时写入，
 * 这样合并后的牌阵不会退回默认模板，再次拆开也还在原位。
 * dx/dy 是单卡中心相对牌阵中心的偏移（÷牌阵宽/高）；sw/sh 是单卡宽/高占牌阵宽/高的比例。
 */
export interface SpreadSlotLayout {
  slotIndex: number;
  dx: number;
  dy: number;
  sw: number;
  sh: number;
  rot: number;
  flipX?: boolean;
  flipY?: boolean;
}

export interface PageElement {
  id: string;
  label: string;
  kind: ElementKind;
  text: string;
  sub: string;
  /** 以下位置与尺寸都是画布百分比；x/y 是元素中心 */
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number;
  opacity: number;
  z: number;
  visible: boolean;
  locked: boolean;
  flipX: boolean;
  flipY: boolean;
  /* 各类型专用字段 */
  variant?: string;
  cardId?: string;
  faceUp?: boolean;
  reversed?: boolean;
  deckBack?: DeckBackKey;
  spreadId?: string;
  /** 牌阵：group=整组一起变换；单卡模式下会拆成独立 card 元素 */
  spreadMode?: 'group' | 'cards';
  groupId?: string;
  slotIndex?: number;
  /** 拆开时记下原整组牌阵的外框，合并时用它把其他牌阵模板的微调换算到新外框，保证画面位置不漂移 */
  groupFrame?: SpreadFrame;
}

export interface SpreadFrame {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 按“牌阵元素 → 牌阵模板”保存的微调布局：主牌桌与 AI 场景各存各的，同一元素下每个牌阵模板也各存各的。 */
export type SpreadLayoutMap = Record<string, Record<string, SpreadSlotLayout[]>>;

export type RatioKey = '16:9' | '16:10' | '4:3';
export const RATIOS: Record<RatioKey, { w: number; h: number }> = {
  '16:9': { w: 1600, h: 900 },
  '16:10': { w: 1600, h: 1000 },
  '4:3': { w: 1600, h: 1200 },
};

export interface PageScene {
  elements: PageElement[];
}

export interface PageLayoutScheme {
  id: string;
  name: string;
  ratio: RatioKey;
  safeInset: number;
  scenes: Record<SceneId, PageScene>;
  /** 按牌阵元素 id + 牌阵模板 id 分开保存的自定义单卡微调；旧版元素上的 slotLayout 导入时会迁移到这里 */
  spreadLayouts: SpreadLayoutMap;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export const PAGE_STORAGE_KEY = 'fateloom.pagelayouts.v1';
export const PAGE_ACTIVE_KEY = 'fateloom.pagelayout.active.v1';

export function el(partial: Partial<PageElement> & Pick<PageElement, 'id' | 'label' | 'kind'>): PageElement {
  return {
    text: '',
    sub: '',
    x: 50,
    y: 50,
    w: 16,
    h: 10,
    rot: 0,
    opacity: 1,
    z: 10,
    visible: true,
    locked: false,
    flipX: false,
    flipY: false,
    ...partial,
  };
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

export function cloneScheme(scheme: PageLayoutScheme): PageLayoutScheme {
  return clone(scheme);
}

export function uid(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${random}`;
}

function parseSlotLayoutArray(rawLayout: unknown, maxSlots: number): SpreadSlotLayout[] {
  if (!Array.isArray(rawLayout) || maxSlots <= 0) return [];
  const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
  const result: SpreadSlotLayout[] = [];
  const seenSlots = new Set<number>();
  for (const rawSlot of rawLayout.slice(0, 64)) {
    if (!rawSlot || typeof rawSlot !== 'object') continue;
    const s = rawSlot as Partial<SpreadSlotLayout>;
    const slotIndex = Math.floor(num(s.slotIndex, -1));
    if (slotIndex < 0 || slotIndex >= Math.min(24, maxSlots) || seenSlots.has(slotIndex)) continue;
    const sw = num(s.sw, 0);
    const sh = num(s.sh, 0);
    if (sw < 0.02 || sw > 4 || sh < 0.02 || sh > 4) continue;
    seenSlots.add(slotIndex);
    result.push({
      slotIndex,
      dx: Math.max(-3, Math.min(3, num(s.dx, 0))),
      dy: Math.max(-3, Math.min(3, num(s.dy, 0))),
      sw,
      sh,
      rot: num(s.rot, 0),
      flipX: s.flipX === true,
      flipY: s.flipY === true,
    });
  }
  return result;
}

export function safeParseScheme(raw: unknown): PageLayoutScheme | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Partial<PageLayoutScheme>;
  if (typeof value.name !== 'string' || !value.scenes || typeof value.scenes !== 'object') return null;
  const ratio: RatioKey = value.ratio === '16:10' || value.ratio === '4:3' ? value.ratio : '16:9';
  const now = Date.now();
  const spreadLayouts: SpreadLayoutMap = {};
  const rawLayoutsMap = (value as { spreadLayouts?: unknown }).spreadLayouts;
  if (rawLayoutsMap && typeof rawLayoutsMap === 'object' && !Array.isArray(rawLayoutsMap)) {
    for (const [elementId, rawBySpread] of Object.entries(rawLayoutsMap).slice(0, 200)) {
      if (!elementId || !rawBySpread || typeof rawBySpread !== 'object' || Array.isArray(rawBySpread)) continue;
      const bySpread: Record<string, SpreadSlotLayout[]> = {};
      for (const [spreadId, rawLayout] of Object.entries(rawBySpread).slice(0, 32)) {
        const spread = SPREAD_BY_ID[spreadId];
        if (!spread || !Array.isArray(rawLayout)) continue;
        const parsed = parseSlotLayoutArray(rawLayout, spread.slots.length);
        if (parsed.length > 0) bySpread[spreadId] = parsed;
      }
      if (Object.keys(bySpread).length > 0) spreadLayouts[elementId] = bySpread;
    }
  }
  const scenes = {} as Record<SceneId, PageScene>;
  for (const sceneId of SCENE_IDS) {
    const rawScene = (value.scenes as Record<string, unknown>)[sceneId];
    const rawElements =
      rawScene && typeof rawScene === 'object' && Array.isArray((rawScene as PageScene).elements)
        ? (rawScene as PageScene).elements
        : [];
    const elements: PageElement[] = [];
    const seen = new Set<string>();
    for (const item of rawElements) {
      if (!item || typeof item !== 'object') continue;
      const e = item as Partial<PageElement>;
      const kinds: ElementKind[] = ['text', 'button', 'mascot', 'guide', 'card', 'cardbox', 'spread', 'panel', 'decor'];
      if (!e.kind || !kinds.includes(e.kind)) continue;
      let id = typeof e.id === 'string' && e.id ? e.id : uid('el');
      while (seen.has(id)) id = uid('el');
      seen.add(id);
      const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
      const spreadId = typeof e.spreadId === 'string' && SPREAD_BY_ID[e.spreadId] ? e.spreadId : undefined;
      // 兼容旧版：旧文件把自定义布局直接放在牌阵元素的 slotLayout 上，导入时迁到 spreadLayouts[元素id][牌阵模板id]
      if (e.kind === 'spread') {
        const legacySpreadId = spreadId ?? 'three';
        const legacySpread = SPREAD_BY_ID[legacySpreadId];
        const legacyLayout = parseSlotLayoutArray((e as { slotLayout?: unknown }).slotLayout, legacySpread?.slots.length ?? 0);
        if (legacyLayout.length > 0 && !spreadLayouts[id]?.[legacySpreadId]) {
          spreadLayouts[id] = { ...(spreadLayouts[id] ?? {}), [legacySpreadId]: legacyLayout };
        }
      }
      const groupFrameRaw = (e as { groupFrame?: unknown }).groupFrame;
      let groupFrame: SpreadFrame | undefined;
      if (groupFrameRaw && typeof groupFrameRaw === 'object') {
        const gf = groupFrameRaw as Partial<SpreadFrame>;
        const gx = num(gf.x, NaN);
        const gy = num(gf.y, NaN);
        const gw = num(gf.w, NaN);
        const gh = num(gf.h, NaN);
        if (Number.isFinite(gx) && Number.isFinite(gy) && gw > 0 && gh > 0) groupFrame = { x: gx, y: gy, w: gw, h: gh };
      }
      elements.push(
        el({
          id,
          label: typeof e.label === 'string' ? e.label : KIND_LABEL[e.kind],
          kind: e.kind,
          text: typeof e.text === 'string' ? e.text : '',
          sub: typeof e.sub === 'string' ? e.sub : '',
          x: num(e.x, 50),
          y: num(e.y, 50),
          w: Math.max(0.6, num(e.w, 16)),
          h: Math.max(0.6, num(e.h, 10)),
          rot: num(e.rot, 0),
          opacity: Math.min(1, Math.max(0.05, num(e.opacity, 1))),
          z: num(e.z, 10),
          visible: e.visible !== false,
          locked: e.locked === true,
          flipX: e.flipX === true,
          flipY: e.flipY === true,
          variant: typeof e.variant === 'string' ? e.variant : undefined,
          cardId: typeof e.cardId === 'string' && TAROT_BY_ID[e.cardId] ? e.cardId : undefined,
          faceUp: e.faceUp === true,
          reversed: e.reversed === true,
          deckBack: e.deckBack === 'ii' ? 'ii' : e.deckBack === 'i' ? 'i' : undefined,
          spreadId,
          spreadMode: e.spreadMode === 'cards' ? 'cards' : e.spreadMode === 'group' ? 'group' : undefined,
          groupId: typeof e.groupId === 'string' ? e.groupId : undefined,
          slotIndex: typeof e.slotIndex === 'number' ? e.slotIndex : undefined,
          groupFrame: e.kind === 'card' && e.groupId ? groupFrame : undefined,
        }),
      );
    }
    scenes[sceneId] = { elements };
  }
  return {
    id: typeof value.id === 'string' && value.id ? value.id : uid('scheme'),
    name: value.name.trim().slice(0, 40) || '未命名方案',
    ratio,
    safeInset: Math.min(20, Math.max(0, typeof value.safeInset === 'number' ? value.safeInset : 5)),
    scenes,
    spreadLayouts,
    notes: typeof value.notes === 'string' ? value.notes : '',
    createdAt: typeof value.createdAt === 'number' ? value.createdAt : now,
    updatedAt: typeof value.updatedAt === 'number' ? value.updatedAt : now,
  };
}

/* ------------------------------------------------------------------ */
/* 三个界面的默认方案（照着示意图与当前真实界面摆的一版初稿）                   */
/* ------------------------------------------------------------------ */

export function makeDefaultScheme(): PageLayoutScheme {
  const now = Date.now();
  return {
    id: "scheme-reference",
    name: "方案 A · 修正版",
    ratio: "16:9",
    safeInset: 5,
    notes:
      "在「方案 A · 示意图参考初稿」基础上修正：顶栏功能按钮组（原坐标超出右边界）改为 31.06% 宽的紧凑尺寸并移回 5% 安全区内；主牌桌引路人改为大号立绘 + 独立气泡（气泡里不再带小号引路人头像）。纯装饰元素（蜡烛、钥匙、罗盘等）按参考图贴边摆放，安全区检查只要求它们不出画框；AI 场景的罗盘略微缩小，完整落在画框内且不压住第一张牌。其余元素均在 5% 安全区内。正式页面按这份坐标落地，仍可在编辑器里继续拖动、缩放、改字后再导出。",
    createdAt: now,
    updatedAt: now,
    spreadLayouts: {},
    scenes: {
      cover: {
        elements: [
          el({ id: "cv-decor-moon", label: "装饰 · 观月罗盘", kind: "decor", variant: "deco_moon", x: 34.817, y: 21.7031, w: 14.5361, h: 25.9227, opacity: 0.9, z: 3 }),
          el({ id: "cv-decor-candle", label: "装饰 · 烛火", kind: "decor", variant: "deco_candle", x: 88.86, y: 28.45, w: 15.7174, h: 24.6087, rot: 17.792, opacity: 0.9, z: 3 }),
          el({ id: "cv-decor-key", label: "装饰 · 黄铜钥匙", kind: "decor", variant: "deco_key", x: 79.5011, y: 82.1565, w: 12.2609, h: 19.4879, rot: 28.7418, opacity: 0.86, z: 3 }),
          el({ id: "cv-decor-feather", label: "装饰 · 渡鸦羽毛", kind: "decor", variant: "deco_feather", x: 37.3815, y: 74.1855, w: 11.4022, h: 20.5217, opacity: 0.86, z: 3 }),
          el({ id: "cv-mascot", label: "引路人", kind: "mascot", x: 19.7153, y: 55.7717, w: 27.3001, h: 48.6202, z: 8 }),
          el({ id: "cv-title", label: "主标题", kind: "text", text: "zero·命运织机", sub: "ZERO · FATELOOM", x: 58.6154, y: 30.6477, w: 72.2263, h: 17.4741, z: 10 }),
          el({ id: "cv-tagline", label: "副标题 / 标语", kind: "text", text: "在星夜与丝线之间，问一问命运。", x: 58.6154, y: 45.7919, w: 60.5769, h: 6.9896, z: 9 }),
          el({ id: "cv-start", label: "开启按钮", kind: "button", text: "开启命运织机", x: 58.6154, y: 64.4309, w: 25.6287, h: 9.7855, z: 12 }),
          el({ id: "cv-note", label: "底部小字", kind: "text", text: "点击「开启命运织机」直接进入空牌桌，不弹任何窗口", x: 50, y: 92, w: 46, h: 4.6, opacity: 0.72, z: 9 }),
        ],
      },
      table: {
        elements: [
          el({ id: "tb-decor-compass", label: "装饰 · 黄铜罗盘", kind: "decor", variant: "deco_compass", x: 16.5935, y: 72.2531, w: 13.3478, h: 26.6473, opacity: 0.85, z: 3 }),
          el({ id: "tb-decor-candle", label: "装饰 · 烛火", kind: "decor", variant: "deco_candle", x: 14.0761, y: 36.8543, w: 20, h: 35.3816, opacity: 0.85, z: 3 }),
          el({ id: "tb-empty", label: "空牌桌提示（空桌时显示）", kind: "panel", variant: "hint", text: "牌桌已经铺好", sub: "点右上角「问卜」写下此刻最想问的事，选好主题与牌阵。", x: 43, y: 46, w: 34, h: 15, z: 20, visible: false }),
          el({ id: "tb-spread", label: "牌阵（时间之流）", kind: "spread", spreadId: "three", spreadMode: "group", deckBack: "i", x: 50, y: 48.35, w: 48.2391, h: 56.9192, z: 10 }),
          el({ id: "tb-box", label: "牌盒（右侧俯视）", kind: "cardbox", x: 84.6228, y: 38.7754, w: 17.0109, h: 50.8309, z: 45 }),
          el({ id: "tb-brand", label: "顶栏 · 品牌", kind: "text", variant: "brand", text: "命运织机", sub: "ZERO · FATELOOM", x: 19.7713, y: 12.4005, w: 24.723, h: 12.5517, z: 50 }),
          el({ id: "tb-question", label: "顶栏 · 问题气泡", kind: "panel", variant: "question", text: "接下来三个月，我该把力气放在哪里？", sub: "占卜之问 · 时间之流 · 3 张", x: 51.0606, y: 20.26, w: 43.7408, h: 9.6531, z: 51 }),
          el({ id: "tb-nav", label: "顶栏 · 功能按钮组", kind: "panel", variant: "nav", text: "问卜 牌库 牌组 历史 桌面 设置 音乐 AI 解牌", sub: "问卜", x: 79.47, y: 10.33, w: 31.06, h: 6.2, z: 52 }),
          el({ id: "tb-tray", label: "底部托盘（牌意 / 对话）", kind: "panel", variant: "tray", text: "先写下一个问题", sub: "点右上角「问卜」，选择主题与牌阵，再开始这一次占卜。", x: 50, y: 90, w: 88, h: 9.6, z: 55 }),
          el({ id: "tb-mascot", label: "引路人（大号）", kind: "mascot", x: 87.1902, y: 73.8019, w: 13.6196, h: 24.6957, z: 56 }),
          el({ id: "tb-guide", label: "引路人气泡（无小头像）", kind: "guide", text: "引路人的提示会出现在这里。", x: 66.79, y: 82.5, w: 26.39, h: 6.59, z: 57 }),
        ],
      },
      ai: {
        elements: [
          el({ id: "ai-decor-compass", label: "装饰 · 黄铜罗盘", kind: "decor", variant: "deco_compass", x: 5.85, y: 39.4029, w: 8.4, h: 14.93, rot: 29.5075, opacity: 0.85, z: 3 }),
          el({ id: "ai-decor-candle", label: "装饰 · 烛火", kind: "decor", variant: "deco_candle", x: 12.038, y: 78.7507, w: 19.7283, h: 35.1163, opacity: 0.85, z: 3 }),
          el({ id: "ai-spread", label: "牌阵（时间之流）", kind: "spread", spreadId: "three", spreadMode: "group", faceUp: true, deckBack: "i", x: 36.4293, y: 47.3716, w: 51.3696, h: 70.3953, z: 10 }),
          el({ id: "ai-box", label: "牌盒（右侧俯视）", kind: "cardbox", x: 84.62, y: 38.78, w: 17.01, h: 50.83, z: 45 }),
          el({ id: "ai-brand", label: "顶栏 · 品牌", kind: "text", variant: "brand", text: "命运织机", sub: "ZERO · FATELOOM", x: 22.9837, y: 11.6758, w: 28.7022, h: 10.1362, z: 50 }),
          el({ id: "ai-question", label: "顶栏 · 问题气泡", kind: "panel", variant: "question", text: "接下来三个月，我该把力气放在哪里？", sub: "占卜之问 · 时间之流 · 3 张", x: 37.5163, y: 19.0222, w: 56.6522, h: 6.7546, z: 51 }),
          el({ id: "ai-nav", label: "顶栏 · 功能按钮组", kind: "panel", variant: "nav", text: "问卜 牌库 牌组 历史 桌面 设置 音乐 AI 解牌", sub: "问卜", x: 79.47, y: 10.33, w: 31.06, h: 6.2, z: 52 }),
          el({ id: "ai-mascot", label: "引路人", kind: "mascot", x: 57.2661, y: 81.419, w: 11.4604, h: 19.6648, z: 70 }),
          el({ id: "ai-panel", label: "AI 解读面板（打开状态）", kind: "panel", variant: "ai", text: "牌阵已经完整展开。你可以点「开始解读」，也可以直接问我关于这次占卜的任何问题。", sub: "织线引路人 · 本地演示解读", x: 79.0054, y: 62.6232, w: 28, h: 60, z: 72 }),
          el({ id: "ai-guide", label: "引路人 + 气泡", kind: "guide", text: "牌盒收好了。点牌背翻开它们（已翻开 0 / 3）。", x: 90, y: 16, w: 18, h: 10, z: 40, visible: false }),
        ],
      },
    },
  };
}

export function loadSchemes(): PageLayoutScheme[] {
  try {
    const raw = localStorage.getItem(PAGE_STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      const list = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === 'object' && Array.isArray((parsed as { schemes?: unknown }).schemes)
          ? (parsed as { schemes: unknown[] }).schemes
          : [];
      const schemes = list
        .map((item) => safeParseScheme(item))
        .filter((item): item is PageLayoutScheme => Boolean(item));
      if (schemes.length > 0) return schemes;
    }
  } catch {
    // fall through to default
  }
  return [makeDefaultScheme()];
}

export function persistSchemes(schemes: PageLayoutScheme[]): boolean {
  try {
    localStorage.setItem(PAGE_STORAGE_KEY, JSON.stringify({ version: 1, schemes }));
    return true;
  } catch {
    return false;
  }
}

export function loadActiveSchemeId(schemes: PageLayoutScheme[]): string {
  try {
    const id = localStorage.getItem(PAGE_ACTIVE_KEY);
    if (id && schemes.some((s) => s.id === id)) return id;
  } catch {
    // ignore
  }
  return schemes[0].id;
}

export function saveActiveSchemeId(id: string): void {
  try {
    localStorage.setItem(PAGE_ACTIVE_KEY, id);
  } catch {
    // ignore
  }
}

/* ------------------------------------------------------------------ */
/* 牌阵：整组 ↔ 单卡                                                      */
/* ------------------------------------------------------------------ */

const CARD_ASPECT = 12 / 7;

function frameOf(scheme: PageLayoutScheme) {
  return RATIOS[scheme.ratio];
}

/** 取某个牌阵元素在某个牌阵模板下保存的微调（按 slotIndex 排序）；没有则返回 undefined。 */
export function getSpreadLayout(scheme: PageLayoutScheme, elementId: string, spreadId: string): SpreadSlotLayout[] | undefined {
  const saved = scheme.spreadLayouts?.[elementId]?.[spreadId];
  if (!saved || saved.length === 0) return undefined;
  return [...saved].sort((a, b) => a.slotIndex - b.slotIndex);
}

/** 取当前牌阵模板有效的自定义布局；张数/牌位与模板不一致的旧异常数据会退回默认模板。 */
export function resolveSpreadSlotLayout(scheme: PageLayoutScheme, spreadEl: PageElement): SpreadSlotLayout[] | undefined {
  const spread = SPREAD_BY_ID[spreadEl.spreadId ?? 'three'] ?? SPREAD_BY_ID.three;
  const saved = getSpreadLayout(scheme, spreadEl.id, spread.id);
  if (!saved || saved.length !== spread.slots.length) return undefined;
  const indices = new Set(saved.map((slot) => slot.slotIndex));
  for (const slot of spread.slots) if (!indices.has(slot.index)) return undefined;
  return saved;
}

export function explodeSpread(scheme: PageLayoutScheme, spreadEl: PageElement): PageElement[] {
  const frame = frameOf(scheme);
  const spread = SPREAD_BY_ID[spreadEl.spreadId ?? 'three'] ?? SPREAD_BY_ID.three;
  const W = (spreadEl.w / 100) * frame.w;
  const H = (spreadEl.h / 100) * frame.h;
  const baseX = (spreadEl.x / 100) * frame.w;
  const baseY = (spreadEl.y / 100) * frame.h;
  const slotName = (index: number) =>
    spread.slots.find((slot) => slot.index === index)?.name ?? spread.slots[index]?.name ?? `牌位 ${index + 1}`;
  const makeCard = (
    index: number,
    cx: number,
    cy: number,
    wPct: number,
    hPct: number,
    rot: number,
    flipX: boolean,
    flipY: boolean,
  ): PageElement =>
    el({
      id: `${spreadEl.id}-c${index}`,
      label: `牌位 ${index + 1} · ${slotName(index)}`,
      kind: 'card',
      x: (cx / frame.w) * 100,
      y: (cy / frame.h) * 100,
      w: wPct,
      h: hPct,
      rot,
      opacity: spreadEl.opacity,
      z: spreadEl.z + index * 0.01,
      visible: spreadEl.visible,
      locked: spreadEl.locked,
      flipX,
      flipY,
      faceUp: spreadEl.faceUp ?? false,
      reversed: false,
      cardId: spreadEl.cardId,
      deckBack: spreadEl.deckBack ?? 'i',
      spreadId: spread.id,
      spreadMode: 'cards',
      groupId: spreadEl.id,
      slotIndex: index,
      groupFrame: { x: spreadEl.x, y: spreadEl.y, w: spreadEl.w, h: spreadEl.h },
    });

  // 合并时本场景、本牌阵元素、当前牌阵模板保存过“自定义单卡布局”：按保存的相对位置/尺寸还原，不再套默认模板
  const savedLayout = resolveSpreadSlotLayout(scheme, spreadEl);
  if (savedLayout) {
    const spreadRad = ((spreadEl.rot || 0) * Math.PI) / 180;
    const cos = Math.cos(spreadRad);
    const sin = Math.sin(spreadRad);
    const signX = spreadEl.flipX ? -1 : 1;
    const signY = spreadEl.flipY ? -1 : 1;
    const mirrorRot = Boolean(spreadEl.flipX) !== Boolean(spreadEl.flipY);
    return savedLayout.map((item) => {
        const localX = item.dx * W * signX;
        const localY = item.dy * H * signY;
        const cx = baseX + localX * cos - localY * sin;
        const cy = baseY + localX * sin + localY * cos;
        const rot = (mirrorRot ? -item.rot : item.rot) + (spreadEl.rot || 0);
        return makeCard(
          item.slotIndex,
          cx,
          cy,
          item.sw * spreadEl.w,
          item.sh * spreadEl.h,
          rot,
          Boolean(item.flipX) !== Boolean(spreadEl.flipX),
          Boolean(item.flipY) !== Boolean(spreadEl.flipY),
        );
      });
  }

  // 默认模板：按统一几何计算器把整组牌阵还原成独立单卡
  const geo = computeSpreadGeometry(spread, W, H, { padX: 10, padY: 12, maxCardW: 320 });
  return geo.slots.map((slot) =>
    makeCard(
      slot.slot.index,
      baseX + (slot.cx - W / 2),
      baseY + (slot.cy - H / 2),
      (geo.cardW / frame.w) * 100,
      (geo.cardH / frame.h) * 100,
      slot.rotated ? 90 : 0,
      false,
      false,
    ),
  );
}

export function mergeCardGroup(
  scheme: PageLayoutScheme,
  cards: PageElement[],
): { spread: PageElement; removeIds: string[]; layoutsBySpread: Record<string, SpreadSlotLayout[]> } | null {
  if (cards.length === 0) return null;
  const frame = frameOf(scheme);
  const ordered = [...cards].sort((a, b) => (a.slotIndex ?? 999) - (b.slotIndex ?? 999));
  const first = ordered[0];
  const boxes = ordered.map((card) => {
    const cx = (card.x / 100) * frame.w;
    const cy = (card.y / 100) * frame.h;
    const hw = ((card.w / 100) * frame.w) / 2;
    const hh = ((card.h / 100) * frame.h) / 2;
    const rad = ((card.rot || 0) * Math.PI) / 180;
    const cos = Math.abs(Math.cos(rad));
    const sin = Math.abs(Math.sin(rad));
    const ex = hw * cos + hh * sin;
    const ey = hw * sin + hh * cos;
    return { card, cx, cy, minX: cx - ex, maxX: cx + ex, minY: cy - ey, maxY: cy + ey };
  });
  const minX = Math.min(...boxes.map((b) => b.minX));
  const maxX = Math.max(...boxes.map((b) => b.maxX));
  const minY = Math.min(...boxes.map((b) => b.minY));
  const maxY = Math.max(...boxes.map((b) => b.maxY));
  const pad = 8;
  const W = Math.max(1, maxX - minX + pad * 2);
  const H = Math.max(1, maxY - minY + pad * 2);
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  // 把每张牌调整后的相对位置/尺寸一并存进整组牌阵，合并后不会弹回默认模板布局
  const slotLayout: SpreadSlotLayout[] = boxes.map((b, idx) => ({
    slotIndex: Math.max(0, Math.floor(b.card.slotIndex ?? idx)),
    dx: (b.cx - centerX) / W,
    dy: (b.cy - centerY) / H,
    sw: ((b.card.w / 100) * frame.w) / W,
    sh: ((b.card.h / 100) * frame.h) / H,
    rot: b.card.rot || 0,
    flipX: Boolean(b.card.flipX),
    flipY: Boolean(b.card.flipY),
  }));
  const spreadId = first.spreadId ?? 'three';
  const elementId = first.groupId && !cards.some((c) => c.id === first.groupId) ? first.groupId : uid('spread');
  const previousLayouts = scheme.spreadLayouts?.[elementId] ?? {};
  const newFrame: SpreadFrame = {
    x: (centerX / frame.w) * 100,
    y: (centerY / frame.h) * 100,
    w: (W / frame.w) * 100,
    h: (H / frame.h) * 100,
  };
  // 合并会把整组外框收紧到调整后的包围盒；把同一元素下其他牌阵模板的微调换算到新外框，
  // 这样切回其他牌阵时画面仍在原来的绝对位置，不会因为这次合并而偏移/缩放。
  const nextLayouts: Record<string, SpreadSlotLayout[]> = { ...previousLayouts };
  const oldFrame = first.groupFrame;
  if (oldFrame && oldFrame.w > 0 && oldFrame.h > 0 && newFrame.w > 0 && newFrame.h > 0) {
    for (const [sid, layout] of Object.entries(previousLayouts)) {
      if (sid === spreadId) continue;
      nextLayouts[sid] = layout.map((slot) => ({
        ...slot,
        dx: (oldFrame.x + slot.dx * oldFrame.w - newFrame.x) / newFrame.w,
        dy: (oldFrame.y + slot.dy * oldFrame.h - newFrame.y) / newFrame.h,
        sw: slot.sw * oldFrame.w / newFrame.w,
        sh: slot.sh * oldFrame.h / newFrame.h,
      }));
    }
  }
  nextLayouts[spreadId] = slotLayout;
  const spread = el({
    id: elementId,
    label: `牌阵（${SPREAD_BY_ID[spreadId]?.name ?? '时间之流'}）`,
    kind: 'spread',
    spreadId,
    spreadMode: 'group',
    faceUp: ordered.some((c) => c.faceUp),
    cardId: first.cardId,
    deckBack: first.deckBack ?? 'i',
    x: newFrame.x,
    y: newFrame.y,
    w: newFrame.w,
    h: newFrame.h,
    rot: 0,
    opacity: first.opacity,
    z: Math.min(...ordered.map((c) => c.z)),
    visible: first.visible,
    locked: ordered.every((c) => c.locked),
  });
  return {
    spread,
    removeIds: ordered.map((c) => c.id),
    layoutsBySpread: nextLayouts,
  };
}

/* ------------------------------------------------------------------ */
/* 选择包围盒、翻转、安全区检查                                            */
/* ------------------------------------------------------------------ */

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function elementBox(elItem: PageElement): Box {
  return { x: elItem.x - elItem.w / 2, y: elItem.y - elItem.h / 2, w: elItem.w, h: elItem.h };
}

/** 返回画布“像素单位”（按画框比例换算）下的轴对齐包围盒。 */
export function aabbOf(els: PageElement[], frame: { w: number; h: number }): Box {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const item of els) {
    const cxp = (item.x / 100) * frame.w;
    const cyp = (item.y / 100) * frame.h;
    const hw = (item.w / 100) * frame.w / 2;
    const hh = (item.h / 100) * frame.h / 2;
    const rad = (item.rot * Math.PI) / 180;
    const cos = Math.abs(Math.cos(rad));
    const sin = Math.abs(Math.sin(rad));
    const ex = hw * cos + hh * sin;
    const ey = hw * sin + hh * cos;
    minX = Math.min(minX, cxp - ex);
    maxX = Math.max(maxX, cxp + ex);
    minY = Math.min(minY, cyp - ey);
    maxY = Math.max(maxY, cyp + ey);
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

/** 把元素（或一组元素的包围盒）在画布单位里做水平/垂直翻转。 */
export function flipElements(els: PageElement[], selected: PageElement[], frame: { w: number; h: number }, axis: 'x' | 'y'): PageElement[] {
  const box = aabbOf(selected, frame);
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const ids = new Set(selected.map((item) => item.id));
  return els.map((item) => {
    if (!ids.has(item.id)) return item;
    if (axis === 'x') {
      return {
        ...item,
        x: ((2 * cx - (item.x / 100) * frame.w) / frame.w) * 100,
        rot: -item.rot,
        flipX: !item.flipX,
      };
    }
    return {
      ...item,
      y: ((2 * cy - (item.y / 100) * frame.h) / frame.h) * 100,
      rot: -item.rot,
      flipY: !item.flipY,
    };
  });
}

export interface SafeIssue {
  id: string;
  label: string;
  reason: string;
}

/**
 * 比例安全区检查：可见元素是否完整落在画框的安全区内。
 * 纯装饰（kind: 'decor'，如烛火、钥匙、罗盘）按示意图允许贴边出血，只要求不出画框；
 * 文字、按钮、牌阵、牌盒、托盘、气泡、引路人等仍须落在 5% 安全区内。
 */
export function checkSafeArea(scene: PageScene, scheme: PageLayoutScheme): { issues: SafeIssue[]; checked: number } {
  const frame = frameOf(scheme);
  const inset = scheme.safeInset;
  const issues: SafeIssue[] = [];
  let checked = 0;
  for (const item of scene.elements) {
    if (!item.visible) continue;
    checked += 1;
    const box = aabbOf([item], frame);
    const l = (box.x / frame.w) * 100;
    const t = (box.y / frame.h) * 100;
    const r = ((box.x + box.w) / frame.w) * 100;
    const b = ((box.y + box.h) / frame.h) * 100;
    const reasons: string[] = [];
    if (l < -0.01 || t < -0.01 || r > 100.01 || b > 100.01) reasons.push('超出画框');
    else if (item.kind !== 'decor' && (l < inset - 0.01 || t < inset - 0.01 || r > 100 - inset + 0.01 || b > 100 - inset + 0.01)) {
      reasons.push(`压到 ${inset}% 安全区边线`);
    }
    if (reasons.length > 0) issues.push({ id: item.id, label: item.label, reason: reasons.join('、') });
  }
  return { issues, checked };
}

/* ------------------------------------------------------------------ */
/* 示例卡牌（编辑器预览用）                                                */
/* ------------------------------------------------------------------ */

const SAMPLE_IDS = ['major-00', 'major-01', 'major-10', 'major-17', 'major-21', 'cups-01', 'wands-03', 'swords-06', 'pentacles-10'];

export function sampleCardId(slotIndex: number): string {
  return SAMPLE_IDS[slotIndex % SAMPLE_IDS.length] ?? ALL_CARD_IDS[slotIndex % ALL_CARD_IDS.length] ?? 'major-00';
}

export function anyCardId(preferred?: string): string {
  return preferred && TAROT_BY_ID[preferred] ? preferred : sampleCardId(0);
}

/* 下面两个仅用于让 Vite 不在类型检查中报未使用（数据来源自检） */
export const SPREAD_CATEGORIES: SpreadCategory[] = [...new Set(SPREADS.map((s) => s.category))];
export const SUIT_KEYS: SuitKey[] = ['major', 'wands', 'cups', 'swords', 'pentacles'];
