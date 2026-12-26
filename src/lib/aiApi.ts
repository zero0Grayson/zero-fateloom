import { resolveSpread } from './customSpreads';
import { TAROT_BY_ID } from '../data/tarot';
import type { ChatMessage, ReadingSession } from '../types';

/* ============================================================
   API 配置（只保存非密钥字段；密钥只放内存 / sessionStorage）
   ============================================================ */

export interface AiApiConfig {
  baseUrl: string;
  model: string;
  stream: boolean;
  temperature: number;
  timeoutMs: number;
}

export interface AiModelOption {
  id: string;
  name: string;
}

export interface AiChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AiUsage {
  inputTokens?: number;
  outputTokens?: number;
}

export interface ChatCompletionResult {
  text: string;
  finishReason: string | null;
  usage: AiUsage;
}

export type AiApiErrorCode =
  | 'invalid_config'
  | 'missing_secret'
  | 'network_error'
  | 'http_error'
  | 'stream_error'
  | 'cancelled';

export class AiApiError extends Error {
  code: AiApiErrorCode;
  status?: number;

  constructor(code: AiApiErrorCode, message: string, status?: number) {
    super(message);
    this.name = 'AiApiError';
    this.code = code;
    this.status = status;
  }
}

export const AI_CONFIG_STORAGE_KEY = 'fateloom.ai.v1';
export const AI_KEY_SESSION_KEY = 'fateloom.aiKey.v1';

export const DEFAULT_AI_CONFIG: AiApiConfig = {
  baseUrl: 'http://62.84.174.118:41729/v1',
  model: 'opencode-zen-free/deepseek-v4.1-flash-free',
  stream: true,
  temperature: 0.8,
  timeoutMs: 60000,
};

export const CHAT_ENDPOINT = '/chat/completions';
export const MODELS_ENDPOINT = '/models';

/* ============================================================
   地址 / 配置校验
   ============================================================ */

export interface UrlCheck {
  ok: boolean;
  value: string;
  error: string;
}

/** Base URL 只允许 http/https，必须有主机名，不能带用户名密码、查询串或 # 片段。 */
export function checkBaseUrl(raw: string): UrlCheck {
  const input = String(raw ?? '').trim();
  if (!input) return { ok: false, value: '', error: '请填写 Base URL。' };
  if (input.length > 500) return { ok: false, value: '', error: 'Base URL 太长（最多 500 个字符）。' };
  if (input.includes('?') || input.includes('#')) {
    return { ok: false, value: '', error: 'Base URL 不能带 ? 查询参数或 # 片段。' };
  }
  if (input.includes('\\')) {
    return { ok: false, value: '', error: 'Base URL 不能包含反斜杠。' };
  }
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return { ok: false, value: '', error: 'Base URL 格式不正确，例如：http://主机:端口/v1' };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ok: false, value: '', error: 'Base URL 只支持 http 或 https。' };
  }
  if (!url.hostname) return { ok: false, value: '', error: 'Base URL 缺少主机名。' };
  if (url.username || url.password) {
    return { ok: false, value: '', error: 'Base URL 不能包含用户名或密码（不要写 user:pass@host）。' };
  }
  if (url.search || url.hash) {
    return { ok: false, value: '', error: 'Base URL 不能带 ? 查询参数或 # 片段。' };
  }
  const normalized = url.toString().replace(/\/+$/, '');
  if (!normalized) return { ok: false, value: '', error: 'Base URL 格式不正确。' };
  return { ok: true, value: normalized, error: '' };
}

/**
 * 拼接相对接口路径，并确保结果与 Base URL 同源。
 * 只允许 / 开头的相对路径；不允许完整网址、// 开头、反斜杠或 .. 跳转。
 */
export function joinApiUrl(baseUrl: string, endpointPath: string): string {
  const base = checkBaseUrl(baseUrl);
  if (!base.ok) throw new AiApiError('invalid_config', base.error);

  const path = String(endpointPath ?? '').trim();
  if (!path.startsWith('/') || path.startsWith('//')) {
    throw new AiApiError('invalid_config', '接口路径必须是以 / 开头的相对路径。');
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(path) || path.includes('\\') || /(^|\/)\.\.(\/|$)/.test(path)) {
    throw new AiApiError('invalid_config', '接口路径不合法（不能跳转到其它站点）。');
  }

  const joined = `${base.value}${path}`;
  let baseParsed: URL;
  let joinedParsed: URL;
  try {
    baseParsed = new URL(base.value);
    joinedParsed = new URL(joined);
  } catch {
    throw new AiApiError('invalid_config', '接口地址拼接失败。');
  }
  if (joinedParsed.origin !== baseParsed.origin) {
    throw new AiApiError('invalid_config', '接口路径不能跳转到其它站点。');
  }
  return joined;
}

export function validateAiConfig(config: AiApiConfig): string | null {
  const base = checkBaseUrl(config.baseUrl);
  if (!base.ok) return base.error;
  const model = String(config.model ?? '').trim();
  if (!model) return '请填写模型名称，或先点「测试并拉取模型」。';
  if (model.length > 200) return '模型名称太长（最多 200 个字符）。';
  const temp = Number(config.temperature);
  if (!Number.isFinite(temp) || temp < 0 || temp > 2) return '温度（temperature）需要在 0 到 2 之间。';
  const timeout = Number(config.timeoutMs);
  if (!Number.isFinite(timeout) || timeout < 1000 || timeout > 600000) return '超时需要在 1000 到 600000 毫秒之间。';
  return null;
}

/** 对外展示的配置：把 Base URL 规整一下，模型名去掉首尾空格。 */
export function normalizeAiConfig(config: AiApiConfig): AiApiConfig {
  const base = checkBaseUrl(config.baseUrl);
  return {
    baseUrl: base.ok ? base.value : String(config.baseUrl ?? '').trim(),
    model: String(config.model ?? '').trim(),
    stream: Boolean(config.stream),
    temperature: Number.isFinite(Number(config.temperature)) ? Math.min(2, Math.max(0, Number(config.temperature))) : DEFAULT_AI_CONFIG.temperature,
    timeoutMs: Number.isFinite(Number(config.timeoutMs))
      ? Math.min(600000, Math.max(1000, Math.round(Number(config.timeoutMs))))
      : DEFAULT_AI_CONFIG.timeoutMs,
  };
}

/* ============================================================
   本地存取：配置进 localStorage，密钥只进 sessionStorage
   ============================================================ */

export function loadAiConfig(): AiApiConfig {
  try {
    const raw = localStorage.getItem(AI_CONFIG_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_AI_CONFIG };
    const parsed = JSON.parse(raw) as Partial<AiApiConfig> | null;
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_AI_CONFIG };
    const base = typeof parsed.baseUrl === 'string' ? checkBaseUrl(parsed.baseUrl) : null;
    const model = typeof parsed.model === 'string' && parsed.model.trim() ? parsed.model.trim().slice(0, 200) : DEFAULT_AI_CONFIG.model;
    return {
      baseUrl: base?.ok ? base.value : DEFAULT_AI_CONFIG.baseUrl,
      model,
      stream: typeof parsed.stream === 'boolean' ? parsed.stream : DEFAULT_AI_CONFIG.stream,
      temperature:
        typeof parsed.temperature === 'number' && Number.isFinite(parsed.temperature)
          ? Math.min(2, Math.max(0, parsed.temperature))
          : DEFAULT_AI_CONFIG.temperature,
      timeoutMs: DEFAULT_AI_CONFIG.timeoutMs,
    };
  } catch {
    return { ...DEFAULT_AI_CONFIG };
  }
}

export function saveAiConfig(config: AiApiConfig): boolean {
  try {
    localStorage.setItem(AI_CONFIG_STORAGE_KEY, JSON.stringify(normalizeAiConfig(config)));
    return true;
  } catch {
    return false;
  }
}

/** 密钥只从 sessionStorage 读取（关闭标签页即清除）；不读 localStorage，避免误存。 */
export function loadApiKey(): string {
  try {
    return (sessionStorage.getItem(AI_KEY_SESSION_KEY) ?? '').trim();
  } catch {
    return '';
  }
}

export function saveApiKey(key: string): boolean {
  try {
    const value = String(key ?? '').trim();
    if (!value) {
      sessionStorage.removeItem(AI_KEY_SESSION_KEY);
    } else {
      sessionStorage.setItem(AI_KEY_SESSION_KEY, value);
    }
    return true;
  } catch {
    return false;
  }
}

export function clearApiKey(): void {
  try {
    sessionStorage.removeItem(AI_KEY_SESSION_KEY);
  } catch {
    // 忽略：浏览器禁用会话存储时，App 内存里的密钥仍会被清空
  }
}

/* ============================================================
   错误脱敏
   ============================================================ */

export function sanitizeErrorText(text: string, secret?: string): string {
  let out = String(text ?? '');
  if (secret && secret.length >= 4) {
    out = out.split(secret).join('[已隐藏]');
  }
  out = out.replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, '$1[已隐藏]');
  out = out.replace(/((?:api[_-]?key|authorization|token)\s*[:=]\s*)[^\s,;"']+/gi, '$1[已隐藏]');
  out = out.replace(/\s+/g, ' ').trim();
  if (out.length > 240) out = `${out.slice(0, 240)}…`;
  return out;
}

function messageFromUnknown(error: unknown, secret?: string): string {
  if (error instanceof Error) return sanitizeErrorText(error.message, secret);
  return sanitizeErrorText(String(error), secret);
}

/* ============================================================
   模型列表
   ============================================================ */

export function parseModelList(payload: unknown): AiModelOption[] {
  const list = Array.isArray(payload)
    ? payload
    : payload && typeof payload === 'object' && Array.isArray((payload as { data?: unknown }).data)
      ? (payload as { data: unknown[] }).data
      : [];
  const byId = new Map<string, AiModelOption>();
  for (const item of list) {
    let id = '';
    let name = '';
    if (typeof item === 'string') {
      id = item.trim();
      name = id;
    } else if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>;
      id = String(rec.id ?? rec.model ?? '').trim();
      name = String(rec.name ?? rec.display_name ?? rec.displayName ?? id).trim();
    }
    if (!id) continue;
    const key = id.toLowerCase();
    if (byId.has(key)) continue;
    byId.set(key, { id, name: name || id });
  }
  return [...byId.values()]
    .sort((a, b) => {
      const byName = a.name.toLowerCase().localeCompare(b.name.toLowerCase());
      return byName !== 0 ? byName : a.id.toLowerCase().localeCompare(b.id.toLowerCase());
    })
    .slice(0, 2000);
}

export async function fetchModels(options: {
  config: AiApiConfig;
  apiKey: string;
  signal?: AbortSignal;
}): Promise<AiModelOption[]> {
  const { config, apiKey, signal } = options;
  const configError = validateAiConfig(config);
  if (configError) throw new AiApiError('invalid_config', configError);
  const key = String(apiKey ?? '').trim();
  if (!key) throw new AiApiError('missing_secret', '还没有填写 API 密钥。');

  const url = joinApiUrl(config.baseUrl, MODELS_ENDPOINT);
  const ctx = createAbortContext(signal, Math.min(config.timeoutMs || 60000, 30000));
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${key}`,
        Accept: 'application/json',
      },
      signal: ctx.signal,
    });
    if (!res.ok) {
      const body = await readBodySafely(res);
      throw httpError(res.status, body, key);
    }
    const text = await res.text();
    if (text.length > 2 * 1024 * 1024) {
      throw new AiApiError('stream_error', '模型列表响应超过 2 MB，已停止读取。');
    }
    let payload: unknown;
    try {
      payload = JSON.parse(text);
    } catch {
      throw new AiApiError('stream_error', '模型列表返回的不是有效 JSON。');
    }
    return parseModelList(payload);
  } catch (error) {
    throw mapRequestError(error, ctx, key);
  } finally {
    ctx.cleanup();
  }
}

/* ============================================================
   聊天：SSE 流式 + 非流式
   ============================================================ */

interface AbortContext {
  signal: AbortSignal;
  timedOut: () => boolean;
  cleanup: () => void;
}

function createAbortContext(external: AbortSignal | undefined, timeoutMs: number): AbortContext {
  const controller = new AbortController();
  let didTimeout = false;
  const timer = setTimeout(() => {
    didTimeout = true;
    controller.abort();
  }, timeoutMs);
  const onAbort = () => controller.abort();
  if (external) {
    if (external.aborted) controller.abort();
    else external.addEventListener('abort', onAbort, { once: true });
  }
  return {
    signal: controller.signal,
    timedOut: () => didTimeout,
    cleanup: () => {
      clearTimeout(timer);
      external?.removeEventListener('abort', onAbort);
    },
  };
}

async function readBodySafely(res: Response): Promise<string> {
  try {
    const text = await res.text();
    return text.length > 8000 ? text.slice(0, 8000) : text;
  } catch {
    return '';
  }
}

function errorMessageFromPayload(text: string): string {
  if (!text) return '';
  try {
    const data = JSON.parse(text) as { error?: { message?: unknown } | string; message?: unknown; detail?: unknown };
    if (data && typeof data === 'object') {
      if (data.error && typeof data.error === 'object' && data.error.message) return String(data.error.message);
      if (typeof data.error === 'string' && data.error) return data.error;
      if (data.message) return String(data.message);
      if (data.detail) return String(data.detail);
    }
  } catch {
    // 不是 JSON 就按纯文本截取
  }
  return text.replace(/<[^>]+>/g, ' ').trim();
}

function httpError(status: number, body: string, secret: string): AiApiError {
  const detail = sanitizeErrorText(errorMessageFromPayload(body), secret);
  let prefix = `请求失败（HTTP ${status}）`;
  if (status === 401) prefix = '密钥无效或未授权（HTTP 401）';
  else if (status === 403) prefix = '没有权限访问该接口（HTTP 403）';
  else if (status === 404) prefix = '接口地址不存在（HTTP 404），请检查 Base URL 是否包含 /v1';
  else if (status === 429) prefix = '请求太频繁或额度不足（HTTP 429）';
  else if (status >= 500) prefix = `模型服务暂时出错（HTTP ${status}）`;
  return new AiApiError('http_error', detail ? `${prefix}：${detail}` : `${prefix}。`, status);
}

function mapRequestError(error: unknown, ctx: AbortContext, secret: string): AiApiError {
  if (error instanceof AiApiError) {
    return new AiApiError(error.code, sanitizeErrorText(error.message, secret), error.status);
  }
  if (ctx.timedOut()) {
    return new AiApiError('network_error', '请求超时：模型服务没有在限定时间内回应，请稍后再试。');
  }
  if (ctx.signal.aborted) {
    return new AiApiError('cancelled', '已停止生成。');
  }
  if (error instanceof DOMException && error.name === 'AbortError') {
    return new AiApiError('cancelled', '已停止生成。');
  }
  const msg = messageFromUnknown(error, secret);
  const hint =
    /failed to fetch|networkerror|load failed|network request failed|fetch failed/i.test(msg)
      ? '网络请求失败：可能是网络不通，或服务端没有允许浏览器跨域（CORS）；可在服务端允许跨域，或后续用桌面/后端代理转发。'
      : '网络请求失败，请检查网络和 Base URL。';
  return new AiApiError('network_error', hint);
}

function getPathValue(root: unknown, path: string): unknown {
  const parts = path
    .replace(/^\$\.?/, '')
    .replace(/\[(\d+)\]/g, '.$1')
    .split('.')
    .filter(Boolean);
  let cur: unknown = root;
  for (const part of parts) {
    if (cur === null || cur === undefined) return undefined;
    if (Array.isArray(cur)) {
      const idx = Number(part);
      if (!Number.isInteger(idx) || idx < 0 || idx >= cur.length) return undefined;
      cur = cur[idx];
    } else if (typeof cur === 'object') {
      cur = (cur as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return cur;
}

function contentToText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    return value
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part && typeof part === 'object') {
          const rec = part as Record<string, unknown>;
          if (typeof rec.text === 'string') return rec.text;
          if (typeof rec.content === 'string') return rec.content;
        }
        return '';
      })
      .join('');
  }
  return '';
}

interface StreamState {
  text: string;
  finishReason: string | null;
  usage: AiUsage;
  done: boolean;
  error: string | null;
}

function handleSseData(rawData: string, state: StreamState, onDelta: (chunk: string) => void): void {
  const data = rawData.replace(/^\uFEFF/, '').trim();
  if (!data) return;
  if (data === '[DONE]') {
    state.done = true;
    return;
  }
  let payload: unknown;
  try {
    payload = JSON.parse(data);
  } catch {
    throw new AiApiError('stream_error', '流式回复解析失败：收到的数据不是完整 JSON。');
  }
  if (payload && typeof payload === 'object') {
    const errMsg = getPathValue(payload, 'error.message');
    if (typeof errMsg === 'string' && errMsg.trim()) {
      state.error = errMsg.trim();
      throw new AiApiError('stream_error', `模型返回错误：${errMsg.trim()}`);
    }
    if (typeof (payload as { error?: unknown }).error === 'string') {
      const text = (payload as { error: string }).error.trim();
      if (text) {
        state.error = text;
        throw new AiApiError('stream_error', `模型返回错误：${text}`);
      }
    }
  }
  const delta = contentToText(getPathValue(payload, 'choices[0].delta.content'));
  const reason = getPathValue(payload, 'choices[0].finish_reason');
  if (typeof reason === 'string' && reason.trim()) state.finishReason = reason.trim();
  const inTok = Number(getPathValue(payload, 'usage.prompt_tokens'));
  const outTok = Number(getPathValue(payload, 'usage.completion_tokens'));
  if (Number.isFinite(inTok)) state.usage.inputTokens = inTok;
  if (Number.isFinite(outTok)) state.usage.outputTokens = outTok;
  if (delta) {
    state.text += delta;
    onDelta(delta);
  }
}

function findLineBreak(text: string): number {
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '\n' || ch === '\r') return i;
  }
  return -1;
}

/** 解析 SSE 字节流：支持 CRLF/LF/CR、BOM、注释行、多行 data、[DONE] 与 UTF-8 半截字符。 */
async function readSseStream(
  res: Response,
  onDelta: (chunk: string) => void,
): Promise<{ text: string; finishReason: string | null; usage: AiUsage }> {
  if (!res.body) throw new AiApiError('stream_error', '当前浏览器或响应不支持流式读取。');
  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  const state: StreamState = { text: '', finishReason: null, usage: {}, done: false, error: null };

  let buffer = '';
  let firstChunk = true;
  let dataLines: string[] = [];

  const dispatch = () => {
    if (dataLines.length === 0) return;
    const data = dataLines.join('\n');
    dataLines = [];
    handleSseData(data, state, onDelta);
  };

  const feedLine = (line: string) => {
    if (state.done) return;
    if (line === '') {
      dispatch();
      return;
    }
    if (line.startsWith(':')) return;
    const colon = line.indexOf(':');
    const field = colon === -1 ? line : line.slice(0, colon);
    let value = colon === -1 ? '' : line.slice(colon + 1);
    if (value.startsWith(' ')) value = value.slice(1);
    if (field === 'data') dataLines.push(value);
    // event / id / retry 等字段按 SSE 标准忽略
  };

  const consumeBuffer = (flush: boolean) => {
    if (firstChunk) {
      if (buffer.startsWith('\uFEFF')) buffer = buffer.slice(1);
      firstChunk = false;
    }
    while (!state.done) {
      const idx = findLineBreak(buffer);
      if (idx === -1) break;
      const ch = buffer[idx];
      // 分块刚好切在 \r\n 中间时，等下一块确认
      if (ch === '\r' && idx === buffer.length - 1 && !flush) break;
      const line = buffer.slice(0, idx);
      const skip = ch === '\r' && buffer[idx + 1] === '\n' ? 2 : 1;
      buffer = buffer.slice(idx + skip);
      feedLine(line);
    }
    if (flush && !state.done) {
      if (buffer.length > 0) {
        feedLine(buffer);
        buffer = '';
      }
      dispatch();
    }
  };

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        buffer += decoder.decode(value, { stream: true });
        consumeBuffer(false);
        if (state.done) break;
      }
    }
    buffer += decoder.decode();
    consumeBuffer(true);
    if (state.done) {
      // 收到 [DONE] 后不需要继续读；取消底层 reader，避免占用连接
      reader.cancel().catch(() => undefined);
    } else if (!state.text && !state.finishReason) {
      throw new AiApiError('stream_error', '流式回复提前结束，没有收到任何内容。');
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // ignore
    }
  }

  return { text: state.text, finishReason: state.finishReason, usage: state.usage };
}

function parseNonStreamPayload(payload: unknown): ChatCompletionResult {
  if (payload && typeof payload === 'object') {
    const errMsg = getPathValue(payload, 'error.message');
    if (typeof errMsg === 'string' && errMsg.trim()) {
      throw new AiApiError('stream_error', `模型返回错误：${errMsg.trim()}`);
    }
  }
  const text = contentToText(getPathValue(payload, 'choices[0].message.content'));
  const reason = getPathValue(payload, 'choices[0].finish_reason');
  const usage: AiUsage = {};
  const inTok = Number(getPathValue(payload, 'usage.prompt_tokens'));
  const outTok = Number(getPathValue(payload, 'usage.completion_tokens'));
  if (Number.isFinite(inTok)) usage.inputTokens = inTok;
  if (Number.isFinite(outTok)) usage.outputTokens = outTok;
  return {
    text,
    finishReason: typeof reason === 'string' && reason ? reason : null,
    usage,
  };
}

export async function chatCompletion(options: {
  config: AiApiConfig;
  apiKey: string;
  messages: AiChatMessage[];
  signal?: AbortSignal;
  onDelta?: (chunk: string) => void;
}): Promise<ChatCompletionResult> {
  const { config, apiKey, messages, signal, onDelta } = options;
  const configError = validateAiConfig(config);
  if (configError) throw new AiApiError('invalid_config', configError);
  const key = String(apiKey ?? '').trim();
  if (!key) throw new AiApiError('missing_secret', '还没有填写 API 密钥。');
  if (!Array.isArray(messages) || messages.length === 0) {
    throw new AiApiError('invalid_config', '没有可发送的对话内容。');
  }

  const url = joinApiUrl(config.baseUrl, CHAT_ENDPOINT);
  const stream = Boolean(config.stream);
  const body = {
    model: config.model.trim(),
    messages,
    stream,
    temperature: config.temperature,
  };
  const ctx = createAbortContext(signal, config.timeoutMs || 60000);

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: stream ? 'text/event-stream' : 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify(body),
      signal: ctx.signal,
    });

    if (!res.ok) {
      const text = await readBodySafely(res);
      throw httpError(res.status, text, key);
    }

    const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
    if (stream && !contentType.includes('application/json')) {
      const result = await readSseStream(res, (chunk) => onDelta?.(chunk));
      return {
        text: result.text,
        finishReason: result.finishReason,
        usage: result.usage,
      };
    }

    let text: string;
    try {
      text = await res.text();
    } catch (error) {
      throw error;
    }
    if (text.length > 4 * 1024 * 1024) {
      throw new AiApiError('stream_error', '模型回复超过 4 MB，已停止读取。');
    }
    let payload: unknown;
    try {
      payload = JSON.parse(text);
    } catch {
      throw new AiApiError('stream_error', '模型回复不是有效 JSON。');
    }
    const result = parseNonStreamPayload(payload);
    if (stream && !contentType.includes('application/json')) {
      // 一般不会走到这里：流式请求却收到了 JSON，被上面的分支接住；保留兼容
      if (result.text && onDelta) onDelta(result.text);
    }
    return result;
  } catch (error) {
    throw mapRequestError(error, ctx, key);
  } finally {
    ctx.cleanup();
  }
}

/* ============================================================
   占卜上下文 → 发给模型的 messages
   ============================================================ */

function revealedCardLines(session: ReadingSession): string[] {
  const spread = resolveSpread(session.spreadId);
  if (!spread) return [];
  const lines: string[] = [];
  for (const drawn of session.drawn) {
    if (!drawn.flipped) continue;
    const card = TAROT_BY_ID[drawn.cardId];
    const slot = spread.slots[drawn.slotIndex];
    if (!card || !slot) continue;
    const orientation = drawn.reversed ? '逆位' : '正位';
    const meaning = drawn.reversed ? card.reversed : card.upright;
    lines.push(
      `${drawn.slotIndex + 1}. 牌位「${slot.name}」：${card.nameZh}（${orientation}）；关键词：${card.keywords.join('、')}；牌义（原型整理版）：${meaning}`,
    );
  }
  return lines;
}

export function buildReadingMessages(session: ReadingSession, extraUserText?: string): AiChatMessage[] {
  const spread = resolveSpread(session.spreadId);
  const lines = revealedCardLines(session);
  const flippedCount = session.drawn.filter((card) => card.flipped).length;
  const system = [
    '你是「zero · 命运织机」里的「织线引路人」，陪用户一起读塔罗牌。',
    '请用温和、清晰、脚踏实地的简体中文回答；把牌面当作自我反思的镜子，不做绝对化的命运预言，不制造恐慌，不替代医疗、法律或投资等专业意见。',
    '回答时要结合下面列出的真实牌位、牌名、正逆位与牌义，不要编造还没翻开的牌；如果牌还没翻完，先说明目前只看到哪些牌。',
    '',
    '【本次占卜】',
    `问题：${session.question.trim() || '（未填写）'}`,
    `主题：${session.theme}`,
    `牌阵：${spread ? `${spread.name}（共 ${spread.count} 张）` : session.spreadId}`,
    `已翻开：${flippedCount} / ${session.drawn.length || spread?.count || 0} 张`,
    lines.length > 0 ? `已翻开的牌：\n${lines.join('\n')}` : '已翻开的牌：（暂时还没有翻开的牌）',
    '',
    '【回答要求】',
    '1. 先直接回应用户此刻的问题，再引用相关牌面说明理由。',
    '2. 结尾给出 1～3 条用户今天就能做的小建议。',
    '3. 长度控制在 250～550 字左右，除非用户要求更详细。',
  ].join('\n');

  const history = session.chat
    .filter((msg) => msg.text.trim().length > 0)
    .slice(-16)
    .map<AiChatMessage>((msg) => ({ role: msg.role, content: msg.text.trim() }));

  if (extraUserText && extraUserText.trim()) {
    history.push({ role: 'user', content: extraUserText.trim() });
  }

  return [{ role: 'system', content: system }, ...history];
}

/** 给界面显示用的简短来源说明（不含任何密钥）。 */
export function describeAiError(error: unknown): string {
  if (error instanceof AiApiError) return error.message;
  if (error instanceof Error) return sanitizeErrorText(error.message);
  return '未知错误';
}

export type { ChatMessage };
