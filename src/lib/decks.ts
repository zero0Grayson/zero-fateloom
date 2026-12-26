import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { ALL_CARD_IDS, TAROT_BY_ID } from '../data/tarot';
import { readImageFile } from './images';

export type DeckSource = 'builtin' | 'custom';

export interface DeckDef {
  id: string;
  name: string;
  backSrc: string;
  source: DeckSource;
  /** 卡牌 ID → 牌面图片；null 表示整套使用内置矢量占位牌面 */
  faces: Record<string, string> | null;
  createdAt: number;
  updatedAt: number;
  note?: string;
}

export const DECK_STORAGE_KEY = 'fateloom.activeDeckId.v1';
export const DECK_ZIP_FORMAT = 'fateloom-deck';

const BUILTIN_TIME = 1766500000000;

export const BUILTIN_DECKS: DeckDef[] = [
  {
    id: 'builtin-loom-i',
    name: '星夜织机 · 鎏金月',
    backSrc: '/assets/backs/back-loom-i.png',
    source: 'builtin',
    faces: null,
    createdAt: BUILTIN_TIME,
    updatedAt: BUILTIN_TIME,
    note: '用户提供的默认牌背①（罗马数字 I · 金线）＋ 内置矢量占位牌面',
  },
  {
    id: 'builtin-loom-ii',
    name: '星夜织机 · 银月',
    backSrc: '/assets/backs/back-loom-ii.png',
    source: 'builtin',
    faces: null,
    createdAt: BUILTIN_TIME + 1,
    updatedAt: BUILTIN_TIME + 1,
    note: '用户提供的默认牌背②（罗马数字 II · 银线）＋ 内置矢量占位牌面',
  },
];

export const BUILTIN_BACK_CHOICES: Array<{ id: string; label: string; src: string }> = [
  { id: 'loom-i', label: '鎏金月 · 牌背 I', src: '/assets/backs/back-loom-i.png' },
  { id: 'loom-ii', label: '银月 · 牌背 II', src: '/assets/backs/back-loom-ii.png' },
];

export function normalizeName(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\u4e00-\u9fff]/g, '');
}

/** 根据文件名匹配牌 ID：支持 card.id、中文牌名、英文牌名（忽略空格/符号/大小写）。 */
export function matchFaceToCardId(filename: string): string | null {
  const base = normalizeName(filename.replace(/\.[a-z0-9]{2,5}$/i, ''));
  if (!base) return null;
  // 先匹配更长的名字，避免“权杖一”抢先匹配“权杖一零”一类情况。
  const cards = [...ALL_CARD_IDS]
    .map((id) => TAROT_BY_ID[id])
    .filter(Boolean)
    .sort((a, b) => b.nameZh.length - a.nameZh.length);
  for (const card of cards) {
    const candidates = [normalizeName(card.id), normalizeName(card.nameEn), normalizeName(card.nameZh)];
    if (candidates.some((token) => token.length >= 2 && base.includes(token))) return card.id;
  }
  return null;
}

export interface FaceMatchResult {
  faces: Record<string, string>;
  missing: string[];
  total: number;
}

interface PickedFile {
  file: File;
  name: string;
}

function faceLimitFor(file: File) {
  return { maxBytes: 1100 * 1024, maxDimension: 1400 };
}

/** 批量校验并按文件名（可选按选择顺序）匹配整套 78 张牌面。 */
export async function readAndMatchFaces(
  files: File[],
  allowOrderFallback: boolean,
  onProgress?: (done: number, total: number) => void,
): Promise<{ ok: true; faces: Record<string, string>; missing: string[] } | { ok: false; error: string }> {
  const total = files.length;
  if (total === 0) return { ok: false, error: '请先选择牌面图片。' };
  if (total > ALL_CARD_IDS.length) {
    return { ok: false, error: `一次最多选择 78 张牌面（当前选了 ${total} 张）。` };
  }
  const faces: Record<string, string> = {};
  const unmatched: File[] = [];
  let done = 0;
  for (const file of files) {
    const cardId = matchFaceToCardId(file.name);
    if (cardId && !faces[cardId]) {
      const read = await readImageFile(file, faceLimitFor(file));
      if (!read.ok) return { ok: false, error: `「${file.name}」无法使用：${read.error}` };
      faces[cardId] = read.src;
    } else if (cardId && faces[cardId]) {
      return { ok: false, error: `文件名「${file.name}」与另一张图片指向同一张牌（${TAROT_BY_ID[cardId]?.nameZh ?? cardId}），请改名后再选。` };
    } else {
      unmatched.push(file);
    }
    done += 1;
    onProgress?.(done, total);
  }

  if (unmatched.length > 0) {
    const remainingIds = ALL_CARD_IDS.filter((id) => !faces[id]);
    if (allowOrderFallback && remainingIds.length === unmatched.length) {
      for (let i = 0; i < unmatched.length; i += 1) {
        const file = unmatched[i];
        const cardId = remainingIds[i];
        const read = await readImageFile(file, faceLimitFor(file));
        if (!read.ok) return { ok: false, error: `「${file.name}」无法使用：${read.error}` };
        faces[cardId] = read.src;
      }
    } else {
      const sample = unmatched.slice(0, 3).map((file) => file.name).join('、');
      return {
        ok: false,
        error: `有 ${unmatched.length} 张图片无法从文件名识别牌名（${sample}${unmatched.length > 3 ? '…' : ''}）。请改成“愚者.png / major-00.png / wands-01.png”这类文件名，或勾选“按选择顺序对应牌表顺序”。`,
      };
    }
  }

  const missing = ALL_CARD_IDS.filter((id) => !faces[id]);
  if (missing.length > 0) {
    const names = missing.slice(0, 5).map((id) => TAROT_BY_ID[id]?.nameZh ?? id).join('、');
    return {
      ok: false,
      error: `还缺 ${missing.length} 张牌面（${names}${missing.length > 5 ? '…' : ''}）。一套自定义牌面需要完整 78 张。`,
    };
  }
  return { ok: true, faces, missing: [] };
}

/** 候选牌背：统一校验、压缩到适合桌面卡牌的尺寸。 */
export async function readDeckBack(file: File, maxBytes = 1000 * 1024) {
  return readImageFile(file, { maxBytes, maxDimension: 1400 });
}

export function uidDeck(prefix = 'deck'): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
  return `${prefix}-${random}`;
}

/* ------------------------------------------------------------------ */
/* IndexedDB：自定义牌组（包含数十张压缩后的图片，超出 localStorage 容量）      */
/* ------------------------------------------------------------------ */

const DB_NAME = 'fateloom-decks';
const DB_VERSION = 1;
const STORE = 'decks';

function openDeckDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('当前浏览器不支持本地牌组数据库。'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('无法打开本地牌组数据库。'));
  });
}

function idbRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('本地牌组数据库操作失败。'));
  });
}

function isDeckDef(value: unknown): value is DeckDef {
  if (!value || typeof value !== 'object') return false;
  const deck = value as Partial<DeckDef>;
  return (
    typeof deck.id === 'string' &&
    typeof deck.name === 'string' &&
    typeof deck.backSrc === 'string' &&
    (deck.faces === null || (typeof deck.faces === 'object' && deck.faces !== undefined))
  );
}

export async function loadCustomDecks(): Promise<DeckDef[]> {
  try {
    const db = await openDeckDb();
    try {
      const tx = db.transaction(STORE, 'readonly');
      const all = await idbRequest(tx.objectStore(STORE).getAll());
      const decks = Array.isArray(all) ? all.filter(isDeckDef) : [];
      return decks
        .map((deck) => ({
          ...deck,
          source: 'custom' as const,
          id: deck.id.startsWith('custom-') ? deck.id : `custom-${deck.id}`,
        }))
        .sort((a, b) => b.updatedAt - a.updatedAt);
    } finally {
      db.close();
    }
  } catch {
    return [];
  }
}

export async function saveCustomDeck(deck: DeckDef): Promise<boolean> {
  try {
    const db = await openDeckDb();
    try {
      const tx = db.transaction(STORE, 'readwrite');
      await idbRequest(tx.objectStore(STORE).put({ ...deck, source: 'custom' }));
      return true;
    } finally {
      db.close();
    }
  } catch {
    return false;
  }
}

export async function removeCustomDeck(deckId: string): Promise<boolean> {
  try {
    const db = await openDeckDb();
    try {
      const tx = db.transaction(STORE, 'readwrite');
      await idbRequest(tx.objectStore(STORE).delete(deckId));
      return true;
    } finally {
      db.close();
    }
  } catch {
    return false;
  }
}

export function loadActiveDeckId(): string {
  try {
    return localStorage.getItem(DECK_STORAGE_KEY) || BUILTIN_DECKS[0].id;
  } catch {
    return BUILTIN_DECKS[0].id;
  }
}

export function saveActiveDeckId(deckId: string): void {
  try {
    localStorage.setItem(DECK_STORAGE_KEY, deckId);
  } catch {
    // ignore
  }
}

/* ------------------------------------------------------------------ */
/* ZIP + manifest.json 牌组导入 / 导出                                    */
/* ------------------------------------------------------------------ */

export interface DeckManifest {
  format: typeof DECK_ZIP_FORMAT;
  version: 1;
  id: string;
  name: string;
  system: 'rider-waite';
  back: string;
  /** 卡牌 ID → ZIP 内的相对路径；空对象表示使用占位牌面 */
  faces: Record<string, string>;
  exportedAt: number;
}

const MIME_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
};

function dataUrlToBytes(src: string): { mime: string; bytes: Uint8Array } {
  const match = /^data:([^;,]+)?;base64,(.*)$/s.exec(src);
  if (!match) throw new Error('图片数据不是内嵌格式。');
  const mime = match[1] || 'application/octet-stream';
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return { mime, bytes };
}

export async function exportDeckZip(deck: DeckDef): Promise<Uint8Array> {
  if (deck.source !== 'custom') throw new Error('内置牌组没有可导出的自定义图片。');
  const root = 'fateloom-deck/';
  const files: Record<string, Uint8Array> = {};
  let backPath = '';
  if (deck.backSrc.startsWith('data:')) {
    const { mime, bytes } = dataUrlToBytes(deck.backSrc);
    backPath = `images/back.${MIME_EXT[mime] ?? 'png'}`;
    files[root + backPath] = bytes;
  } else {
    const response = await fetch(deck.backSrc);
    if (!response.ok) throw new Error('读取牌背图片失败。');
    backPath = 'images/back.png';
    files[root + backPath] = new Uint8Array(await response.arrayBuffer());
  }
  const facePaths: Record<string, string> = {};
  if (deck.faces) {
    for (const cardId of ALL_CARD_IDS) {
      const src = deck.faces[cardId];
      if (!src) continue;
      const { mime, bytes } = dataUrlToBytes(src);
      const path = `images/faces/${cardId}.${MIME_EXT[mime] ?? 'png'}`;
      files[root + path] = bytes;
      facePaths[cardId] = path;
    }
  }
  const manifest: DeckManifest = {
    format: DECK_ZIP_FORMAT,
    version: 1,
    id: deck.id,
    name: deck.name,
    system: 'rider-waite',
    back: backPath,
    faces: facePaths,
    exportedAt: Date.now(),
  };
  files[root + 'manifest.json'] = strToU8(JSON.stringify(manifest, null, 2));
  return zipSync(files, { level: 0 });
}

export async function importDeckZip(
  file: File,
  existingIds: string[],
): Promise<{ ok: true; deck: DeckDef } | { ok: false; error: string }> {
  if (file.size > 180 * 1024 * 1024) return { ok: false, error: 'ZIP 文件过大（上限 180 MB）。' };
  let entries: Record<string, Uint8Array>;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    entries = unzipSync(bytes);
  } catch {
    return { ok: false, error: 'ZIP 文件已损坏或不是有效的 ZIP 压缩包。' };
  }
  const keys = Object.keys(entries).filter((key) => !key.startsWith('__MACOSX/') && !key.endsWith('/'));
  const manifestKey = keys.filter((key) => key.endsWith('manifest.json')).sort((a, b) => a.length - b.length)[0];
  if (!manifestKey) return { ok: false, error: 'ZIP 里没有找到 manifest.json。' };
  let rawManifest: unknown;
  try {
    rawManifest = JSON.parse(strFromU8(entries[manifestKey]));
  } catch {
    return { ok: false, error: 'manifest.json 不是有效的 JSON。' };
  }
  if (!rawManifest || typeof rawManifest !== 'object') return { ok: false, error: 'manifest.json 内容无效。' };
  const manifest = rawManifest as Partial<DeckManifest>;
  if (manifest.format !== DECK_ZIP_FORMAT) return { ok: false, error: '这不是「命运织机」的牌组压缩包（format 不匹配）。' };
  if (manifest.version !== 1) return { ok: false, error: `不支持的牌组版本：${String(manifest.version)}` };
  if (manifest.system !== 'rider-waite') {
    return { ok: false, error: `牌组体系不兼容：${String(manifest.system)}（当前只支持 rider-waite 韦特体系）` };
  }
  const name = typeof manifest.name === 'string' ? manifest.name.trim().slice(0, 32) : '';
  if (!name) return { ok: false, error: 'manifest.json 缺少牌组名称。' };
  const manifestDir = manifestKey.slice(0, manifestKey.length - 'manifest.json'.length);
  const resolvePath = (value: unknown): string | null => {
    if (typeof value !== 'string' || !value || value.startsWith('/') || value.includes('..')) return null;
    const resolved = manifestDir + value;
    return entries[resolved] ? resolved : null;
  };

  const backKey = resolvePath(manifest.back);
  if (!backKey) return { ok: false, error: 'manifest.json 指向的牌背图片不存在。' };
  const readEntry = async (key: string, maxBytes: number) => {
    const nameOnly = key.split('/').pop() || key;
    const bytes = new Uint8Array(entries[key]);
    const blob = new Blob([bytes.buffer], { type: 'application/octet-stream' });
    const probe = await readImageFile(new File([blob], nameOnly, { type: '' }), { maxBytes, maxDimension: 1400 });
    return probe;
  };
  const backRead = await readEntry(backKey, 1000 * 1024);
  if (!backRead.ok) return { ok: false, error: `牌背图片校验失败：${backRead.error}` };

  const faceEntries = manifest.faces;
  if (faceEntries !== undefined && (typeof faceEntries !== 'object' || faceEntries === null || Array.isArray(faceEntries))) {
    return { ok: false, error: 'manifest.json 里的 faces 字段格式无效。' };
  }
  const manifestFaces = (faceEntries ?? {}) as Record<string, string>;
  const faceIds = Object.keys(manifestFaces);
  if (faceIds.length > 0 && faceIds.length !== ALL_CARD_IDS.length) {
    return { ok: false, error: `牌面数量不完整：需要 78 张，压缩包里是 ${faceIds.length} 张。` };
  }
  const faces: Record<string, string> = {};
  const seenPaths = new Set<string>();
  for (const cardId of faceIds) {
    if (!TAROT_BY_ID[cardId]) return { ok: false, error: `发现了未知的卡牌 ID：${cardId}` };
    const key = resolvePath(manifestFaces[cardId]);
    if (!key) return { ok: false, error: `牌面 ${cardId} 的图片文件不存在。` };
    if (seenPaths.has(key)) return { ok: false, error: `多张牌指向了同一张牌面文件：${key}` };
    seenPaths.add(key);
    const read = await readEntry(key, 1100 * 1024);
    if (!read.ok) return { ok: false, error: `牌面 ${TAROT_BY_ID[cardId].nameZh} 无法读取：${read.error}` };
    faces[cardId] = read.src;
  }
  if (faceIds.length > 0 && ALL_CARD_IDS.some((id) => !faces[id])) {
    return { ok: false, error: '牌面数据不完整，缺少部分卡牌。' };
  }

  const manifestId = typeof manifest.id === 'string' ? manifest.id.trim() : '';
  if (manifestId && existingIds.includes(manifestId)) {
    return { ok: false, error: `牌组 ID「${manifestId}」已存在，不能覆盖已有牌组。请修改 manifest.json 的 id 后重试。` };
  }
  const now = Date.now();
  const deck: DeckDef = {
    id: manifestId.startsWith('custom-') && !existingIds.includes(manifestId) ? manifestId : uidDeck('custom'),
    name,
    backSrc: backRead.src,
    source: 'custom',
    faces: faceIds.length > 0 ? faces : null,
    createdAt: now,
    updatedAt: now,
    note: faceIds.length > 0 ? '从 ZIP + manifest.json 导入的完整牌组' : '从 ZIP + manifest.json 导入（牌面使用内置占位）',
  };
  return { ok: true, deck };
}

export function downloadBytes(bytes: Uint8Array, filename: string, type = 'application/zip'): void {
  const blob = new Blob([bytes as BlobPart], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
