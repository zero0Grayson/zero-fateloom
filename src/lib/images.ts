export interface ImageReadSuccess {
  ok: true;
  src: string;
  width: number;
  height: number;
  animated: boolean;
  bytes: number;
}

export interface ImageReadFailure {
  ok: false;
  error: string;
}

export type ImageReadResult = ImageReadSuccess | ImageReadFailure;

export interface ImageReadOptions {
  maxBytes: number;
  maxDimension: number;
}

const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const MIME_BY_KIND: Record<'png' | 'jpg' | 'gif' | 'webp', string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
};

async function sniffImage(bytes: Uint8Array): Promise<'png' | 'jpg' | 'gif' | 'webp' | null> {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return 'png';
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg';
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38
  ) {
    return 'gif';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'webp';
  }
  return null;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('图片解码失败，可能文件已损坏。'));
    image.src = src;
  });
}

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('读取文件失败。'));
    reader.readAsDataURL(file);
  });
}

/** FileReader 对没有 MIME 的 Blob 会写成 application/octet-stream；按真实嗅探结果纠正 data URL 的 MIME。 */
async function readAsImageDataUrl(file: Blob, kind: 'png' | 'jpg' | 'gif' | 'webp'): Promise<string> {
  const raw = await readAsDataUrl(file);
  return raw.replace(/^data:[^;,]*/, `data:${MIME_BY_KIND[kind]}`);
}

function formatSize(bytes: number): string {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * 导入图片前做真实检查：MIME、Magic Bytes、实际解码结果、尺寸。
 * GIF 保留原始数据与动画帧；过大的静态图会等比缩小并转成 WebP/JPEG。
 */
export async function readImageFile(file: File, options: ImageReadOptions): Promise<ImageReadResult> {
  if (file.type && !ACCEPTED_TYPES.includes(file.type)) {
    return { ok: false, error: '只支持 PNG、JPEG、WebP 或 GIF 图片。' };
  }
  if (file.size > options.maxBytes * 4) {
    return { ok: false, error: `文件太大了（${formatSize(file.size)}），请先压缩后再导入。` };
  }

  let head: Uint8Array;
  try {
    head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  } catch {
    return { ok: false, error: '无法读取文件，请重试。' };
  }
  const kind = await sniffImage(head);
  if (!kind) {
    return { ok: false, error: '文件内容不是有效的图片（未通过格式校验）。' };
  }

  const originalUrl = URL.createObjectURL(file);
  let image: HTMLImageElement;
  try {
    image = await loadImage(originalUrl);
  } catch {
    URL.revokeObjectURL(originalUrl);
    return { ok: false, error: '图片解码失败，可能文件已损坏。' };
  }
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  if (width < 8 || height < 8) {
    URL.revokeObjectURL(originalUrl);
    return { ok: false, error: '图片尺寸太小，无法使用。' };
  }

  if (kind === 'gif') {
    if (file.size > options.maxBytes) {
      URL.revokeObjectURL(originalUrl);
      return {
        ok: false,
        error: `GIF 动图不能超过 ${formatSize(options.maxBytes)}，否则解码负担过重。请压缩帧数或尺寸后再试。`,
      };
    }
    if (Math.max(width, height) > options.maxDimension) {
      URL.revokeObjectURL(originalUrl);
      return {
        ok: false,
        error: `GIF 动图边长请控制在 ${options.maxDimension}px 以内（当前 ${width}×${height}）。`,
      };
    }
    try {
      const src = await readAsImageDataUrl(file, kind);
      return { ok: true, src, width, height, animated: true, bytes: file.size };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : '读取 GIF 失败。' };
    } finally {
      URL.revokeObjectURL(originalUrl);
    }
  }

  // 静态图：本身不大、尺寸合适就原样保留；否则等比缩小再压缩。
  if (file.size <= options.maxBytes && Math.max(width, height) <= options.maxDimension) {
    try {
      const src = await readAsImageDataUrl(file, kind);
      return { ok: true, src, width, height, animated: false, bytes: file.size };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : '读取图片失败。' };
    } finally {
      URL.revokeObjectURL(originalUrl);
    }
  }

  const ratio = Math.min(1, options.maxDimension / Math.max(width, height));
  const targetW = Math.max(1, Math.round(width * ratio));
  const targetH = Math.max(1, Math.round(height * ratio));
  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    URL.revokeObjectURL(originalUrl);
    return { ok: false, error: '当前环境无法处理这张图片，请换一张小一点的图片。' };
  }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, targetW, targetH);
  URL.revokeObjectURL(originalUrl);

  const webp = canvas.toDataURL('image/webp', 0.82);
  const src = webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', 0.84);
  const approxBytes = Math.round((src.length - src.indexOf(',') - 1) * 0.75);
  if (approxBytes > options.maxBytes * 1.35) {
    return {
      ok: false,
      error: `压缩后仍超过 ${formatSize(options.maxBytes)}，请换一张分辨率更低的图片。`,
    };
  }
  return {
    ok: true,
    src,
    width: targetW,
    height: targetH,
    animated: false,
    bytes: approxBytes,
  };
}
