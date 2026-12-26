/**
 * 音效与背景音乐：
 * - 操作音效来自 Kenney.nl 的 CC0（公共领域，可商用、无需署名）音效包；
 * - 背景音乐来自 OpenGameArt 的 CC0 曲目《Mystical Enigmatic Background Music》（CleytonRX）。
 * 浏览器禁止自动播放时静默失败，用户第一次点击后会自动开始；设置里可分别关闭。
 */

export type SoundName =
  | 'click'
  | 'confirm'
  | 'openBox'
  | 'takeDeck'
  | 'shuffle'
  | 'deal'
  | 'flip'
  | 'complete'
  | 'save'
  | 'error';

const SOUND_URLS: Record<SoundName, string> = {
  click: '/assets/audio/click.ogg',
  confirm: '/assets/audio/confirm.ogg',
  openBox: '/assets/audio/open-drawer.ogg',
  takeDeck: '/assets/audio/take-deck.ogg',
  shuffle: '/assets/audio/shuffle.ogg',
  deal: '/assets/audio/deal.ogg',
  flip: '/assets/audio/flip.ogg',
  complete: '/assets/audio/confirm.ogg',
  save: '/assets/audio/complete.ogg',
  error: '/assets/audio/error.ogg',
};

const VOLUME: Record<SoundName, number> = {
  click: 0.42,
  confirm: 0.55,
  openBox: 0.52,
  takeDeck: 0.54,
  shuffle: 0.5,
  deal: 0.42,
  flip: 0.56,
  complete: 0.6,
  save: 0.55,
  error: 0.58,
};

export const BGM_URL = '/assets/audio/bgm-mystical-enigmatic.mp3';

let enabled = true;
let musicEnabled = true;
let bgm: HTMLAudioElement | null = null;
const templates = new Map<SoundName, HTMLAudioElement>();

function ensureTemplate(name: SoundName): HTMLAudioElement | null {
  if (typeof Audio === 'undefined') return null;
  let tpl = templates.get(name);
  if (!tpl) {
    tpl = new Audio(SOUND_URLS[name]);
    tpl.preload = 'auto';
    templates.set(name, tpl);
  }
  return tpl;
}

function ensureBgm(): HTMLAudioElement | null {
  if (typeof Audio === 'undefined') return null;
  if (!bgm) {
    bgm = new Audio(BGM_URL);
    bgm.loop = true;
    bgm.preload = 'metadata';
    bgm.volume = 0.26;
  }
  return bgm;
}

export function setSoundEnabled(value: boolean): void {
  enabled = value;
}

export function isSoundEnabled(): boolean {
  return enabled;
}

export function setMusicEnabled(value: boolean): void {
  musicEnabled = value;
  if (!value) pauseBackgroundMusic();
}

export function isMusicEnabled(): boolean {
  return musicEnabled;
}

/** 在用户点击/触摸后调用，尽量开始循环播放背景音乐（浏览器拦截时静默失败）。 */
export function startBackgroundMusic(): void {
  if (!musicEnabled) return;
  try {
    const audio = ensureBgm();
    if (!audio) return;
    if (audio.paused) {
      const result = audio.play();
      if (result && typeof result.catch === 'function') result.catch(() => {});
    }
  } catch {
    // ignore
  }
}

export function pauseBackgroundMusic(): void {
  try {
    bgm?.pause();
  } catch {
    // ignore
  }
}

/** 预加载全部操作音效（不创建背景音乐，避免页面加载时抢占网络/被浏览器拦截）。 */
export function preloadSounds(): void {
  for (const name of Object.keys(SOUND_URLS) as SoundName[]) ensureTemplate(name);
}

/** 播放音效并返回本次播放的音频节点（用于读取实际时长），关闭音效或失败时返回 null。 */
export function playSound(name: SoundName): HTMLAudioElement | null {
  if (!enabled) return null;
  try {
    const tpl = ensureTemplate(name);
    if (!tpl) return null;
    const node = tpl.cloneNode(true) as HTMLAudioElement;
    node.volume = VOLUME[name] ?? 0.5;
    const result = node.play();
    if (result && typeof result.catch === 'function') result.catch(() => {});
    return node;
  } catch {
    return null;
  }
}

/** 连续多张发牌时稍微错开音量/音高，避免听起来像机械重复。 */
export function playDealSound(): void {
  if (!enabled) return;
  try {
    const tpl = ensureTemplate('deal');
    if (!tpl) return;
    const node = tpl.cloneNode(true) as HTMLAudioElement;
    node.volume = 0.42 + Math.random() * 0.1;
    try {
      node.playbackRate = 0.94 + Math.random() * 0.14;
    } catch {
      // ignore
    }
    const result = node.play();
    if (result && typeof result.catch === 'function') result.catch(() => {});
  } catch {
    // ignore
  }
}
