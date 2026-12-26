/**
 * 正式页面采用的页面布局（同步自用户在布局编辑器 Chrome 本地保存的方案，2026-12-25 19:19）。
 * 主牌桌与 AI 场景共用「桌面布置」的背景，不再各自叠加固定烛火/罗盘装饰。
 * 每个牌阵的单卡微调在 `savedSpreadLayouts.ts` 中，按场景 + 牌阵模板读取。
 */

export interface CoverDecorSpec {
  id: string;
  variant: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number;
  opacity: number;
  z: number;
}

export interface BoxSpec {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const COVER_LAYOUT = {
  decor: [
    { id: 'cv-decor-moon', variant: 'deco_moon', x: 34.817, y: 21.7031, w: 14.5361, h: 25.9227, rot: 0, opacity: 0.9, z: 3 },
    { id: 'cv-decor-candle', variant: 'deco_candle', x: 88.86, y: 28.45, w: 15.7174, h: 24.6087, rot: 17.792, opacity: 0.9, z: 3 },
    { id: 'cv-decor-key', variant: 'deco_key', x: 79.5011, y: 82.1565, w: 12.2609, h: 19.4879, rot: 28.7418, opacity: 0.86, z: 3 },
    { id: 'cv-decor-feather', variant: 'deco_feather', x: 37.3815, y: 74.1855, w: 11.4022, h: 20.5217, rot: 0, opacity: 0.86, z: 3 },
  ] as CoverDecorSpec[],
  mascot: { x: 19.7153, y: 55.7717, w: 27.3001, h: 48.6202, z: 8 },
  title: { x: 58.6154, y: 30.6477, w: 72.2263, h: 17.4741, z: 10 },
  tagline: { x: 58.6154, y: 45.7919, w: 60.5769, h: 6.9896, z: 9 },
  start: { x: 58.6154, y: 64.4309, w: 25.6287, h: 9.7855, z: 12 },
} as const;

const TABLE_SCENE = {
  brand: { x: 12.586, y: 9.565, w: 13.553, h: 6.881 },
  // 用户保存的方案里问题气泡中心 x=35.907 与品牌标识在窄窗口会轻微相碰，向右让 3.2% 保持间距
  question: { x: 39, y: 9.36, w: 39.504, h: 6.293 },
  nav: { x: 79.47, y: 10.33, w: 31.06, h: 6.2 },
  spread: { x: 42.17, y: 47.801, w: 67.626, h: 65.986 },
  mascot: { x: 86.857, y: 73.838, w: 13.62, h: 24.696 },
  guide: { x: 66.79, y: 80.7, w: 26.39, h: 6.59 },
  box: { x: 83.777, y: 44.5, w: 10.808, h: 32.929 },
};

const AI_SCENE = {
  brand: { x: 18.894, y: 10.231, w: 20.522, h: 7.247 },
  question: { x: 28.276, y: 89.653, w: 43.765, h: 8.066 },
  nav: { x: 79.47, y: 10.33, w: 31.06, h: 6.2 },
  spread: { x: 35.581, y: 41.33, w: 54.545, h: 49.215 },
  mascot: { x: 57.745, y: 80.698, w: 15.19, h: 26.93 },
  guide: { x: 90, y: 16, w: 18, h: 10 },
  box: { x: 83.78, y: 30.15, w: 10.81, h: 32.93 },
};

export const TABLE_LAYOUT = {
  tray: { x: 50, y: 90, w: 88, h: 9.6 },
  empty: { x: 43, y: 46, w: 34, h: 15 },
  // AI 打开时右侧面板（ai-panel）
  aiPanel: { x: 80.149, y: 53.215, w: 28.159, h: 80.9 },
} as const;

export const SCENE_LAYOUTS = {
  table: TABLE_SCENE,
  ai: AI_SCENE,
} as const;

export type SceneLayout = typeof TABLE_SCENE;

/** 转成 CSS 自定义属性，供 v03.css 定位正式页面元素。 */
export function sceneCssVars(scene: SceneLayout): Record<string, string> {
  return {
    '--brand-x': `${scene.brand.x}%`,
    '--brand-y': `${scene.brand.y}%`,
    '--brand-w': `${scene.brand.w}%`,
    '--brand-h': `${scene.brand.h}%`,
    '--question-x': `${scene.question.x}%`,
    '--question-y': `${scene.question.y}%`,
    '--question-w': `${scene.question.w}%`,
    '--nav-x': `${scene.nav.x}%`,
    '--nav-y': `${scene.nav.y}%`,
    '--spread-x': `${scene.spread.x}%`,
    '--spread-y': `${scene.spread.y}%`,
    '--spread-w': `${scene.spread.w}%`,
    '--spread-h': `${scene.spread.h}%`,
    '--mascot-x': `${scene.mascot.x}%`,
    '--mascot-y': `${scene.mascot.y}%`,
    '--mascot-w': `${scene.mascot.w}%`,
    '--mascot-h': `${scene.mascot.h}%`,
    '--box-x': `${scene.box.x}%`,
    '--box-y': `${scene.box.y}%`,
    '--box-wp': `${scene.box.w}%`,
    '--box-hp': `${scene.box.h}%`,
    '--guide-x': `${scene.guide.x}%`,
    '--guide-y': `${scene.guide.y}%`,
    '--guide-w': `${scene.guide.w}%`,
    '--guide-h': `${scene.guide.h}%`,
    '--tray-x': `${TABLE_LAYOUT.tray.x}%`,
    '--tray-w': `${TABLE_LAYOUT.tray.w}%`,
    '--empty-x': `${TABLE_LAYOUT.empty.x}%`,
    '--empty-y': `${TABLE_LAYOUT.empty.y}%`,
    '--empty-w': `${TABLE_LAYOUT.empty.w}%`,
    '--empty-h': `${TABLE_LAYOUT.empty.h}%`,
    '--ai-panel-x': `${TABLE_LAYOUT.aiPanel.x}%`,
    '--ai-panel-y': `${TABLE_LAYOUT.aiPanel.y}%`,
    '--ai-panel-w': `${TABLE_LAYOUT.aiPanel.w}%`,
    '--ai-panel-h': `${TABLE_LAYOUT.aiPanel.h}%`,
  };
}
