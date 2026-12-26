import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

/** 与 src/data/tarot.ts 一致的 78 张牌 ID（顺序：大阿卡纳 22 张 → 权杖/圣杯/宝剑/星币各 14 张）。 */
export const CARD_IDS = [
  ...Array.from({ length: 22 }, (_, i) => `major-${String(i).padStart(2, '0')}`),
  ...['wands', 'cups', 'swords', 'pentacles'].flatMap((suit) => [
    ...Array.from({ length: 10 }, (_, i) => `${suit}-${String(i + 1).padStart(2, '0')}`),
    ...['page', 'knight', 'queen', 'king'].map((rank) => `${suit}-${rank}`),
  ]),
];
const ALL_CARD_IDS = CARD_IDS;

/* ------------------------------------------------------------------ */
/* 纯 Node 生成 PNG（给自动化测试做真实可解码的图片素材，无需第三方依赖）      */
/* ------------------------------------------------------------------ */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

/**
 * 生成一张 RGB PNG。pixel(x, y, w, h) 返回 [r, g, b]（0-255）。
 */
export function makePng(width, height, pixel) {
  const stride = width * 3 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y += 1) {
    const row = y * stride;
    raw[row] = 0;
    for (let x = 0; x < width; x += 1) {
      const [r, g, b] = pixel(x, y, width, height);
      const at = row + 1 + x * 3;
      raw[at] = r;
      raw[at + 1] = g;
      raw[at + 2] = b;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // truecolor
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** 竖向渐变 + 边框的牌背测试图。 */
export function makeBackPng(width = 350, height = 600, tone = [40, 24, 78]) {
  return makePng(width, height, (x, y, w, h) => {
    const edge = x < 10 || y < 10 || x >= w - 10 || y >= h - 10;
    if (edge) return [226, 190, 116];
    const t = y / h;
    const shine = Math.round(24 * Math.sin((x / w) * Math.PI));
    return [
      Math.min(255, Math.round(tone[0] + 60 * t) + shine),
      Math.min(255, Math.round(tone[1] + 30 * t) + shine),
      Math.min(255, Math.round(tone[2] + 90 * (1 - t)) + shine),
    ];
  });
}

/** 78 张牌面测试图：每张一个可区分的纯色块 + 横条，真实可解码。 */
export function makeFacePng(index) {
  const hue = (index * 37) % 360;
  const [r, g, b] = hslToRgb(hue / 360, 0.55, 0.42);
  return makePng(140, 240, (x, y, w, h) => {
    const border = x < 6 || y < 6 || x >= w - 6 || y >= h - 6;
    if (border) return [244, 220, 160];
    const band = (index % 5) * 12 + 20;
    if (y > band && y < band + 10) return [250, 246, 230];
    const k = 0.8 + 0.2 * (y / h);
    return [Math.round(r * k), Math.round(g * k), Math.round(b * k)];
  });
}

function hslToRgb(h, s, l) {
  let r;
  let g;
  let b2;
  if (s === 0) {
    r = g = b2 = l;
  } else {
    const hue2rgb = (p, q, t) => {
      let tt = t;
      if (tt < 0) tt += 1;
      if (tt > 1) tt -= 1;
      if (tt < 1 / 6) return p + (q - p) * 6 * tt;
      if (tt < 1 / 2) return q;
      if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
      return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b2 = hue2rgb(p, q, h - 1 / 3);
  }
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b2 * 255)];
}

/**
 * 生成一套牌面文件名。renames 可把某几张改成「中文牌名.png / 英文牌名.png」验证自动识别。
 */
export function faceFileNames(renames = {}) {
  return ALL_CARD_IDS.map((id, i) => renames[i] ?? `${id}.png`);
}

/** 把测试素材写到磁盘，返回路径信息。 */
export function writeFixtures(dir, { renames = {} } = {}) {
  fs.mkdirSync(dir, { recursive: true });
  const facesDir = path.join(dir, 'faces');
  fs.mkdirSync(facesDir, { recursive: true });
  const back = path.join(dir, 'my-back.png');
  fs.writeFileSync(back, makeBackPng(350, 600, [34, 52, 96]));
  const names = faceFileNames(renames);
  const faces = [];
  for (let i = 0; i < ALL_CARD_IDS.length; i += 1) {
    const file = path.join(facesDir, names[i]);
    fs.writeFileSync(file, makeFacePng(i));
    faces.push(file);
  }
  const bad = path.join(dir, 'broken-image.png');
  fs.writeFileSync(bad, Buffer.from('这不是真正的图片，只是改名成 png 的文字。', 'utf8'));
  const tiny = path.join(dir, 'tiny.png');
  fs.writeFileSync(tiny, makePng(4, 4, () => [255, 0, 0]));
  const notImage = path.join(dir, 'notes.txt');
  fs.writeFileSync(notImage, 'hello');
  return { dir, back, faces, facesDir, bad, tiny, notImage, names };
}
