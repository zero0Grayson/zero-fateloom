import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { ALL_CARD_IDS, TAROT_BY_ID } from '../data/tarot';
import { SPREADS, SPREAD_BY_ID } from '../data/spreads';
import { computeSpreadGeometry } from '../lib/layout';
import { activeScheme, loadLayouts } from '../lib/storage';
import { Icon, type IconName } from '../components/Art';
import { CardBox } from '../components/CardBox';
import { DECOR_ITEMS, DecorArt } from '../components/DecorArt';
import { Mascot } from '../components/Mascot';
import { TarotCard } from '../components/TarotCard';
import { TableScene } from '../components/TableScene';
import {
  KIND_LABEL,
  RATIOS,
  SCENE_IDS,
  SCENE_LABEL,
  aabbOf,
  cloneScheme,
  explodeSpread,
  flipElements,
  getSpreadLayout,
  loadActiveSchemeId,
  loadSchemes,
  makeDefaultScheme,
  mergeCardGroup,
  persistSchemes,
  resolveSpreadSlotLayout,
  safeParseScheme,
  sampleCardId,
  saveActiveSchemeId,
  uid,
  checkSafeArea,
  anyCardId,
  el,
  type Box,
  type DeckBackKey,
  type ElementKind,
  type PageElement,
  type PageLayoutScheme,
  type PageScene,
  type PanelVariant,
  type RatioKey,
  type SceneId,
  type SpreadLayoutMap,
} from './model';

/* ------------------------------------------------------------------ */

type Corner = 'nw' | 'ne' | 'se' | 'sw';
const CORNERS: Corner[] = ['nw', 'ne', 'se', 'sw'];
const BACK_SRC: Record<DeckBackKey, string> = {
  i: '/assets/backs/back-loom-i.png',
  ii: '/assets/backs/back-loom-ii.png',
};
const TABLE_BG = { kind: 'builtin' as const, id: 'night-table', name: '星夜牌桌' };
const NAV_ICONS: IconName[] = ['wand', 'book', 'cards', 'history', 'edit', 'gear', 'music', 'spark'];
const PANEL_VARIANTS: Array<{ value: PanelVariant; label: string }> = [
  { value: 'question', label: '顶栏 · 问题气泡' },
  { value: 'nav', label: '顶栏 · 功能按钮组' },
  { value: 'tray', label: '底部托盘' },
  { value: 'hint', label: '空牌桌提示' },
  { value: 'ai', label: 'AI 解读面板' },
];

interface PaletteItem {
  key: string;
  label: string;
  icon: IconName;
  make: () => PageElement;
}

const PALETTE: PaletteItem[] = [
  {
    key: 'title',
    label: '标题文字',
    icon: 'edit',
    make: () =>
      el({ id: uid('el'), label: '标题文字', kind: 'text', text: '新的标题文字', sub: '副标题 / 英文', x: 46, y: 30, w: 40, h: 11, z: 20 }),
  },
  {
    key: 'text',
    label: '正文文字',
    icon: 'book',
    make: () => el({ id: uid('el'), label: '正文文字', kind: 'text', text: '在这里写一段说明文字', x: 46, y: 62, w: 34, h: 6, z: 20 }),
  },
  {
    key: 'button',
    label: '按钮',
    icon: 'spark',
    make: () => el({ id: uid('el'), label: '按钮', kind: 'button', text: '点我一下', x: 46, y: 50, w: 18, h: 7.4, z: 20 }),
  },
  {
    key: 'mascot',
    label: '引路人',
    icon: 'heart',
    make: () => el({ id: uid('el'), label: '引路人', kind: 'mascot', x: 40, y: 60, w: 9, h: 16, z: 20 }),
  },
  {
    key: 'guide',
    label: '引路人+气泡',
    icon: 'info',
    make: () =>
      el({ id: uid('el'), label: '引路人 + 气泡', kind: 'guide', text: '引路人的提示会出现在这里。', sub: '织线引路人', x: 84, y: 76, w: 21, h: 12, z: 20 }),
  },
  {
    key: 'card',
    label: '单张牌（牌背）',
    icon: 'cards',
    make: () => el({ id: uid('el'), label: '单张牌 · 牌背', kind: 'card', faceUp: false, deckBack: 'i', x: 46, y: 46, w: 5.6, h: 17.1, z: 20 }),
  },
  {
    key: 'card-face',
    label: '单张牌（牌面）',
    icon: 'cards',
    make: () => el({ id: uid('el'), label: '单张牌 · 牌面', kind: 'card', faceUp: true, cardId: 'major-00', deckBack: 'i', x: 52, y: 46, w: 6.2, h: 18.9, z: 21 }),
  },
  {
    key: 'spread',
    label: '牌阵（整组）',
    icon: 'cards',
    make: () =>
      el({ id: uid('el'), label: '牌阵（时间之流）', kind: 'spread', spreadId: 'three', spreadMode: 'group', faceUp: false, deckBack: 'i', x: 44, y: 47, w: 56, h: 72, z: 20 }),
  },
  {
    key: 'cardbox',
    label: '牌盒',
    icon: 'layerUp',
    make: () => el({ id: uid('el'), label: '牌盒（右侧俯视）', kind: 'cardbox', x: 88, y: 28, w: 8.2, h: 21, z: 40 }),
  },
  {
    key: 'question',
    label: '问题气泡',
    icon: 'info',
    make: () =>
      el({ id: uid('el'), label: '顶栏 · 问题气泡', kind: 'panel', variant: 'question', text: '把此刻最想问的事写在这里', sub: '占卜之问 · 时间之流 · 3 张', x: 32, y: 5, w: 30, h: 6.4, z: 50 }),
  },
  {
    key: 'nav',
    label: '功能按钮组',
    icon: 'spark',
    make: () =>
      el({ id: uid('el'), label: '顶栏 · 功能按钮组', kind: 'panel', variant: 'nav', text: '问卜 牌库 牌组 历史 桌面 设置 音乐 AI 解牌', sub: '问卜', x: 80, y: 5, w: 35, h: 6.4, z: 50 }),
  },
  {
    key: 'tray',
    label: '底部托盘',
    icon: 'hand',
    make: () =>
      el({ id: uid('el'), label: '底部托盘', kind: 'panel', variant: 'tray', text: '牌意标题会出现在这里', sub: '点一张已经翻开的牌，这里会显示它所在的牌位与牌义。', x: 50, y: 93, w: 92, h: 10, z: 50 }),
  },
  {
    key: 'hint',
    label: '空桌提示',
    icon: 'star',
    make: () =>
      el({ id: uid('el'), label: '空牌桌提示', kind: 'panel', variant: 'hint', text: '牌桌已经铺好', sub: '点右上角「问卜」写下此刻最想问的事。', x: 44, y: 46, w: 34, h: 15, z: 20 }),
  },
  {
    key: 'ai',
    label: 'AI 面板',
    icon: 'spark',
    make: () =>
      el({ id: uid('el'), label: 'AI 解读面板', kind: 'panel', variant: 'ai', text: 'AI 的解读会显示在这里。', sub: '织线引路人 · 本地演示解读', x: 82, y: 58, w: 28, h: 54, z: 70 }),
  },
  {
    key: 'decor',
    label: '桌面装饰',
    icon: 'star',
    make: () => el({ id: uid('el'), label: '桌面装饰', kind: 'decor', variant: 'deco_moon', x: 20, y: 60, w: 5.4, h: 9.6, z: 5, opacity: 0.9 }),
  },
];

function makeBlankScheme(): PageLayoutScheme {
  const now = Date.now();
  return {
    id: uid('scheme'),
    name: '空白方案',
    ratio: '16:9',
    safeInset: 5,
    notes: '',
    createdAt: now,
    updatedAt: now,
    spreadLayouts: {},
    scenes: { cover: { elements: [] }, table: { elements: [] }, ai: { elements: [] } },
  };
}

/* ------------------------------------------------------------------ */
/* 小控件                                                                */
/* ------------------------------------------------------------------ */

function NumField({
  label,
  value,
  step = 0.5,
  min,
  max,
  suffix,
  onChange,
  testId,
}: {
  label: string;
  value: number;
  step?: number;
  min?: number;
  max?: number;
  suffix?: string;
  onChange: (value: number) => void;
  testId?: string;
}) {
  const clean = Math.round(value * 100) / 100;
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <label className="le-num">
      <span>{label}</span>
      <div className="le-num-box">
        <input
          type="number"
          step={step}
          value={draft ?? String(clean)}
          data-testid={testId}
          onFocus={() => setDraft(String(clean))}
          onChange={(event) => {
            const raw = event.target.value;
            setDraft(raw);
            const n = Number(raw);
            if (raw.trim() === '' || !Number.isFinite(n)) return;
            let v = n;
            if (min !== undefined) v = Math.max(min, v);
            if (max !== undefined) v = Math.min(max, v);
            onChange(v);
          }}
          onBlur={() => setDraft(null)}
        />
        {suffix && <em>{suffix}</em>}
      </div>
    </label>
  );
}

/* ------------------------------------------------------------------ */
/* 各元素的预览                                                          */
/* ------------------------------------------------------------------ */

function SpreadVisual({ item, scheme }: { item: PageElement; scheme: PageLayoutScheme }) {
  const spread = SPREAD_BY_ID[item.spreadId ?? 'three'] ?? SPREAD_BY_ID.three;
  const frame = RATIOS[scheme.ratio];
  const W = Math.max(1, (item.w / 100) * frame.w);
  const H = Math.max(1, (item.h / 100) * frame.h);

  // 每个场景的每个牌阵元素、每个牌阵模板各存一份微调：只取当前元素 + 当前模板的布局，不串到别的牌阵
  const savedLayout = resolveSpreadSlotLayout(scheme, item);
  const customSlots = savedLayout
    ? savedLayout.map((slot) => ({
        key: `slot-${slot.slotIndex}`,
        slotIndex: slot.slotIndex,
        left: (0.5 + slot.dx) * 100,
        top: (0.5 + slot.dy) * 100,
        width: slot.sw * 100,
        height: slot.sh * 100,
        rot: slot.rot || 0,
        flipX: Boolean(slot.flipX),
        flipY: Boolean(slot.flipY),
      }))
    : null;

  const slots =
    customSlots && customSlots.length > 0
      ? customSlots
      : (() => {
          const geo = computeSpreadGeometry(spread, W, H, { padX: 10, padY: 12, maxCardW: 320 });
          return geo.slots.map((slot, i) => ({
            key: slot.slot.id,
            slotIndex: i,
            left: (slot.cx / W) * 100,
            top: (slot.cy / H) * 100,
            width: (geo.cardW / W) * 100,
            height: (geo.cardH / H) * 100,
            rot: slot.rotated ? 90 : 0,
            flipX: false,
            flipY: false,
          }));
        })();

  return (
    <div className="le-spreadflex">
      {slots.map((slot) => (
        <div
          key={slot.key}
          className="le-spread-slot"
          style={{
            left: `${slot.left}%`,
            top: `${slot.top}%`,
            width: `${slot.width}%`,
            height: `${slot.height}%`,
            transform: `translate(-50%, -50%) rotate(${slot.rot}deg) scale(${slot.flipX ? -1 : 1}, ${slot.flipY ? -1 : 1})`,
          }}
        >
          {item.faceUp ? (
            <TarotCard
              card={TAROT_BY_ID[sampleCardId(slot.slotIndex)]}
              faceUp
              reversed={slot.slotIndex % 3 === 1}
            />
          ) : (
            <img src={BACK_SRC[item.deckBack ?? 'i']} alt="" draggable={false} />
          )}
        </div>
      ))}
    </div>
  );
}

function PanelVisual({ item }: { item: PageElement }) {
  const variant = (item.variant as PanelVariant | undefined) ?? 'question';
  if (variant === 'nav') {
    const names = item.text.trim().split(/\s+/).filter(Boolean);
    const list = names.length > 0 ? names : ['问卜', '牌库', '牌组', '历史', '桌面', '设置', '音乐', 'AI 解牌'];
    return (
      <div className="le-panel le-panel--nav">
        {list.map((name, i) => (
          <span key={`${name}-${i}`} className={`le-nav-item ${i === 0 ? 'is-hot' : ''}`}>
            <Icon name={NAV_ICONS[i % NAV_ICONS.length]} />
            <em>{name}</em>
          </span>
        ))}
      </div>
    );
  }
  if (variant === 'tray') {
    return (
      <div className="le-panel le-panel--tray">
        <span className="le-tray-ico">
          <Icon name="hand" />
        </span>
        <div className="le-tray-text">
          <strong>{item.text}</strong>
          <p>{item.sub}</p>
        </div>
        <span className="le-tray-ai">
          <Icon name="spark" />
          AI 解牌
        </span>
      </div>
    );
  }
  if (variant === 'hint') {
    return (
      <div className="le-panel le-panel--hint">
        <span className="le-hint-mark">✦</span>
        <strong>{item.text}</strong>
        <p>{item.sub}</p>
      </div>
    );
  }
  if (variant === 'ai') {
    return (
      <div className="le-panel le-panel--ai">
        <div className="le-ai-head">
          <span className="le-ai-avatar">
            <Mascot />
          </span>
          <div className="le-ai-title">
            <strong>AI 解牌</strong>
            <small>{item.sub}</small>
          </div>
          <span className="le-ai-close">×</span>
        </div>
        <div className="le-ai-body">
          <div className="le-ai-msg">
            <span className="le-ai-who">AI</span>
            <p>{item.text}</p>
          </div>
          <div className="le-ai-msg le-ai-msg--user">
            <p>我想先听听这次占卜最核心的提醒。</p>
          </div>
        </div>
        <div className="le-ai-composer">
          <span>把心里的疑问说出来…</span>
          <i>发送</i>
        </div>
      </div>
    );
  }
  return (
    <div className="le-panel le-panel--question">
      <span className="le-q-label">占卜之问</span>
      <span className="le-q-text">{item.text}</span>
      <span className="le-q-sub">{item.sub}</span>
    </div>
  );
}

function ElementVisual({ item, scheme }: { item: PageElement; scheme: PageLayoutScheme }) {
  switch (item.kind) {
    case 'text':
      if (item.variant === 'brand') {
        return (
          <div className="le-text le-text--brand">
            <span className="le-brand-star">✦</span>
            <div>
              <strong>{item.text}</strong>
              <small>{item.sub}</small>
            </div>
          </div>
        );
      }
      return (
        <div className="le-text">
          <strong>{item.text}</strong>
          {item.sub ? <span>{item.sub}</span> : null}
        </div>
      );
    case 'button':
      return (
        <div className="le-button">
          <span>✦</span>
          <strong>{item.text}</strong>
          <em>›</em>
        </div>
      );
    case 'mascot':
      return (
        <div className="le-mascot">
          <Mascot />
        </div>
      );
    case 'guide':
      return (
        <div className="le-guide">
          <div className="le-guide-bubble">
            {item.sub ? <strong>{item.sub}</strong> : null}
            <p>{item.text}</p>
          </div>
        </div>
      );
    case 'card': {
      if (item.faceUp) {
        return (
          <div className="le-cardfill">
            <TarotCard card={TAROT_BY_ID[anyCardId(item.cardId)]} faceUp reversed={Boolean(item.reversed)} />
          </div>
        );
      }
      return <img className="le-back-img" src={BACK_SRC[item.deckBack ?? 'i']} alt="" draggable={false} />;
    }
    case 'cardbox':
      return (
        <div className="le-cardboxfill">
          <CardBox phase="closed" onOpen={() => undefined} onTakeOut={() => undefined} />
        </div>
      );
    case 'spread':
      return <SpreadVisual item={item} scheme={scheme} />;
    case 'panel':
      return <PanelVisual item={item} />;
    case 'decor':
      return <DecorArt assetId={item.variant ?? 'deco_moon'} className="le-decor" />;
    default:
      return null;
  }
}

/* ------------------------------------------------------------------ */
/* 拖拽状态                                                              */
/* ------------------------------------------------------------------ */

interface DragBase {
  snapshot: PageLayoutScheme;
  startX: number;
  startY: number;
  rect: DOMRect;
  W: number;
  H: number;
  selIds: string[];
  snaps: Record<string, PageElement>;
  moved: boolean;
}
interface MoveDrag extends DragBase {
  mode: 'move';
}
interface ResizeDrag extends DragBase {
  mode: 'resize';
  corner: Corner;
  single: boolean;
  groupBox: Box | null;
}
interface RotateDrag extends DragBase {
  mode: 'rotate';
  single: boolean;
  centerX: number;
  centerY: number;
  startAngle: number;
}
interface MarqueeDrag {
  mode: 'marquee';
  startX: number;
  startY: number;
  rect: DOMRect;
  baseSel: string[];
}
type DragState = MoveDrag | ResizeDrag | RotateDrag | MarqueeDrag;

interface SelectionRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/* ------------------------------------------------------------------ */
/* 主组件                                                                */
/* ------------------------------------------------------------------ */

export default function LayoutEditor() {
  const initialSchemesRef = useRef<PageLayoutScheme[] | null>(null);
  if (!initialSchemesRef.current) initialSchemesRef.current = loadSchemes();
  const [schemes, setSchemes] = useState<PageLayoutScheme[]>(initialSchemesRef.current);
  const [activeId, setActiveId] = useState<string>(() => loadActiveSchemeId(initialSchemesRef.current ?? []));
  const [sceneId, setSceneId] = useState<SceneId>('table');
  const [selected, setSelected] = useState<string[]>([]);
  const [past, setPast] = useState<PageLayoutScheme[]>([]);
  const [future, setFuture] = useState<PageLayoutScheme[]>([]);
  const [showSafe, setShowSafe] = useState(true);
  const [reportOpen, setReportOpen] = useState(false);
  const [notice, setNotice] = useState<{ text: string; kind: 'ok' | 'err' } | null>(null);
  const [savedAt, setSavedAt] = useState('');
  const [stageSize, setStageSize] = useState({ w: 900, h: 560 });
  const [marquee, setMarquee] = useState<SelectionRect | null>(null);
  const [focusTick, setFocusTick] = useState(0);

  // 预览背景与「桌面布置」当前选用的桌布保持一致（两边共用同一套背景）
  const editorBackground = useMemo(() => {
    try {
      return activeScheme(loadLayouts()).background;
    } catch {
      return TABLE_BG;
    }
  }, []);

  const curScheme: PageLayoutScheme =
    schemes.find((s) => s.id === activeId) ?? schemes[0] ?? initialSchemesRef.current[0];
  const safeCurScheme = curScheme ?? initialSchemesRef.current[0];
  const scene: PageScene = safeCurScheme.scenes[sceneId];

  /* ---- refs（给窗口事件 / 指针拖拽读取最新值） ---- */
  const schemesRef = useRef(schemes);
  schemesRef.current = schemes;
  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;
  const sceneIdRef = useRef(sceneId);
  sceneIdRef.current = sceneId;
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const curSchemeRef = useRef(safeCurScheme);
  curSchemeRef.current = safeCurScheme;
  const dragRef = useRef<DragState | null>(null);
  const editRef = useRef<{ key: string; time: number }>({ key: '', time: 0 });
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const textInputRef = useRef<HTMLInputElement | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const getCur = useCallback((): PageLayoutScheme => {
    const list = schemesRef.current;
    return list.find((s) => s.id === activeIdRef.current) ?? list[0];
  }, []);

  const notify = useCallback((text: string, kind: 'ok' | 'err' = 'ok') => {
    setNotice({ text, kind });
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 3600);
  }, []);

  useEffect(
    () => () => {
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    },
    [],
  );

  /* ---- 自动保存 ---- */
  useEffect(() => {
    const ok = persistSchemes(schemes);
    saveActiveSchemeId(activeId);
    if (ok) setSavedAt(new Date().toLocaleTimeString('zh-CN', { hour12: false }));
  }, [schemes, activeId]);

  /* ---- 舞台尺寸 ---- */
  useEffect(() => {
    const node = stageRef.current;
    if (!node) return;
    const update = () => {
      setStageSize((prev) => {
        const w = Math.round(node.clientWidth);
        const h = Math.round(node.clientHeight);
        return prev.w === w && prev.h === h ? prev : { w, h };
      });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(node);
    window.addEventListener('resize', update);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);

  const frame = RATIOS[safeCurScheme.ratio];
  const dispScale = Math.min(
    Math.max(120, stageSize.w - 28) / frame.w,
    Math.max(120, stageSize.h - 28) / frame.h,
  );
  const dispW = Math.max(120, Math.floor(frame.w * dispScale));
  const dispH = Math.max(80, Math.floor(frame.h * dispScale));

  /* ---- 保存历史 + 修改场景 ---- */
  const pushPast = useCallback((key: string | null, snapshot?: PageLayoutScheme) => {
    const cur = snapshot ?? getCur();
    const now = Date.now();
    if (key && editRef.current.key === key && now - editRef.current.time < 800) {
      editRef.current.time = now;
      return;
    }
    editRef.current = key ? { key, time: now } : { key: '', time: 0 };
    setPast((p) => [...p, cloneScheme(cur)].slice(-80));
    setFuture([]);
  }, [getCur]);

  const commitScheme = useCallback(
    (patch: Partial<PageLayoutScheme>, historyKey?: string) => {
      const cur = getCur();
      if (historyKey !== '__live__') pushPast(historyKey ?? null, cur);
      const nextScheme: PageLayoutScheme = { ...cur, ...patch, updatedAt: Date.now() };
      setSchemes((list) => list.map((s) => (s.id === cur.id ? nextScheme : s)));
    },
    [getCur, pushPast],
  );

  const commitEls = useCallback(
    (nextEls: PageElement[], historyKey?: string) => {
      const cur = getCur();
      commitScheme({ scenes: { ...cur.scenes, [sceneIdRef.current]: { elements: nextEls } } }, historyKey);
    },
    [commitScheme, getCur],
  );

  const patchScheme = useCallback(
    (patch: Partial<PageLayoutScheme>, historyKey?: string) => {
      const cur = getCur();
      if (historyKey !== '__live__') pushPast(historyKey ?? null, cur);
      const next = { ...cur, ...patch, updatedAt: Date.now() };
      setSchemes((list) => list.map((s) => (s.id === cur.id ? next : s)));
    },
    [getCur, pushPast],
  );

  /* ---- 撤销 / 重做 ---- */
  const undo = useCallback(() => {
    setPast((p) => {
      if (p.length === 0) return p;
      const prev = p[p.length - 1];
      const cur = getCur();
      setFuture((f) => [cloneScheme(cur), ...f].slice(0, 80));
      setSchemes((list) => list.map((s) => (s.id === prev.id ? prev : s)));
      return p.slice(0, -1);
    });
    editRef.current = { key: '', time: 0 };
  }, [getCur]);

  const redo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0];
      const cur = getCur();
      setPast((p) => [...p, cloneScheme(cur)].slice(-80));
      setSchemes((list) => list.map((s) => (s.id === next.id ? next : s)));
      return f.slice(1);
    });
    editRef.current = { key: '', time: 0 };
  }, [getCur]);

  /* ---- 切换方案 / 场景 ---- */
  const switchScheme = useCallback((id: string) => {
    setActiveId(id);
    saveActiveSchemeId(id);
    setSelected([]);
    setPast([]);
    setFuture([]);
    setReportOpen(false);
    editRef.current = { key: '', time: 0 };
  }, []);

  const switchScene = useCallback((id: SceneId) => {
    setSceneId(id);
    setSelected([]);
    setReportOpen(false);
  }, []);

  /* ---- 安全区检查 ---- */
  const safeResult = useMemo(() => checkSafeArea(scene, safeCurScheme), [scene, safeCurScheme]);

  /* ---- 元素修改辅助 ---- */
  const patchEl = useCallback(
    (id: string, patch: Partial<PageElement> | ((item: PageElement) => Partial<PageElement>), historyKey?: string) => {
      const cur = getCur();
      const els = cur.scenes[sceneIdRef.current].elements;
      const next = els.map((item) => {
        if (item.id !== id) return item;
        const part = typeof patch === 'function' ? patch(item) : patch;
        return { ...item, ...part };
      });
      commitEls(next, historyKey);
    },
    [commitEls, getCur],
  );

  const replaceSelected = useCallback(
    (mapper: (item: PageElement) => PageElement, historyKey?: string) => {
      const cur = getCur();
      const ids = new Set(selectedRef.current);
      if (ids.size === 0) return;
      const els = cur.scenes[sceneIdRef.current].elements;
      commitEls(
        els.map((item) => (ids.has(item.id) ? mapper(item) : item)),
        historyKey,
      );
    },
    [commitEls, getCur],
  );

  /* ---- 图层操作 ---- */
  const removeSelected = useCallback(() => {
    const cur = getCur();
    const ids = new Set(selectedRef.current);
    const els = cur.scenes[sceneIdRef.current].elements;
    const removable = els.filter((item) => ids.has(item.id) && !item.locked);
    if (removable.length === 0) return;
    const removeIds = new Set(removable.map((item) => item.id));
    const nextLayouts: SpreadLayoutMap = { ...(cur.spreadLayouts ?? {}) };
    for (const item of removable) if (item.kind === 'spread') delete nextLayouts[item.id];
    commitScheme({
      scenes: { ...cur.scenes, [sceneIdRef.current]: { elements: els.filter((item) => !removeIds.has(item.id)) } },
      spreadLayouts: nextLayouts,
    });
    setSelected((prev) => prev.filter((id) => !removeIds.has(id)));
  }, [commitScheme, getCur]);

  const duplicateSelected = useCallback(() => {
    const cur = getCur();
    const ids = new Set(selectedRef.current);
    const els = cur.scenes[sceneIdRef.current].elements;
    const elsClone = cloneScheme(cur).scenes[sceneIdRef.current].elements;
    const clones: PageElement[] = [];
    const clonedLayouts: SpreadLayoutMap = {};
    for (const item of els) {
      if (!ids.has(item.id)) continue;
      const newId = uid('el');
      clones.push({
        ...elsClone.find((e) => e.id === item.id)!,
        id: newId,
        label: `${item.label} 副本`,
        x: item.x + 2.4,
        y: item.y + 2.4,
        z: item.z + 1,
        groupId: undefined,
        groupFrame: undefined,
        spreadMode: item.kind === 'spread' ? 'group' : item.spreadMode,
      });
      const sourceLayouts = cur.spreadLayouts?.[item.id];
      if (sourceLayouts) {
        clonedLayouts[newId] = Object.fromEntries(
          Object.entries(sourceLayouts).map(([spreadId, layout]) => [spreadId, layout.map((slot) => ({ ...slot }))]),
        );
      }
    }
    if (clones.length === 0) return;
    commitScheme({
      scenes: { ...cur.scenes, [sceneIdRef.current]: { elements: [...els, ...clones] } },
      spreadLayouts: { ...(cur.spreadLayouts ?? {}), ...clonedLayouts },
    });
    setSelected(clones.map((c) => c.id));
  }, [commitScheme, getCur]);

  useEffect(() => {
    if (focusTick > 0 && textInputRef.current) {
      textInputRef.current.focus();
      textInputRef.current.select();
    }
  }, [focusTick]);

  /* ================================================================ */
  /* 拖拽 / 缩放 / 旋转 / 框选                                          */
  /* ================================================================ */

  const startMove = (event: ReactPointerEvent<HTMLDivElement>, item: PageElement) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    const cur = getCur();
    const els = cur.scenes[sceneIdRef.current].elements;
    const already = selectedRef.current.includes(item.id);
    let nextSel: string[];
    if (event.shiftKey) {
      nextSel = already ? selectedRef.current.filter((id) => id !== item.id) : [...selectedRef.current, item.id];
      setSelected(nextSel);
      if (already) return;
    } else if (!already) {
      nextSel = [item.id];
      setSelected(nextSel);
    } else {
      nextSel = selectedRef.current;
    }
    const live = els.find((e) => e.id === item.id);
    if (!live || live.locked) return;
    const ids = nextSel.filter((id) => {
      const it = els.find((e) => e.id === id);
      return Boolean(it && it.visible && !it.locked);
    });
    if (ids.length === 0) return;
    const rc = canvasRef.current?.getBoundingClientRect();
    if (!rc) return;
    const snaps: Record<string, PageElement> = {};
    for (const it of els) if (ids.includes(it.id)) snaps[it.id] = { ...it };
    dragRef.current = {
      mode: 'move',
      snapshot: cloneScheme(cur),
      startX: event.clientX,
      startY: event.clientY,
      rect: rc,
      W: rc.width,
      H: rc.height,
      selIds: ids,
      snaps,
      moved: false,
    };
  };

  const startResize = (event: ReactPointerEvent<HTMLElement>, corner: Corner) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    event.preventDefault();
    const cur = getCur();
    const els = cur.scenes[sceneIdRef.current].elements;
    const ids = selectedRef.current.filter((id) => {
      const it = els.find((e) => e.id === id);
      return Boolean(it && it.visible && !it.locked);
    });
    if (ids.length === 0) return;
    const rc = canvasRef.current?.getBoundingClientRect();
    if (!rc) return;
    const snaps: Record<string, PageElement> = {};
    for (const it of els) if (ids.includes(it.id)) snaps[it.id] = { ...it };
    const single = ids.length === 1;
    const groupBox = single ? null : aabbOf(Object.values(snaps), { w: rc.width, h: rc.height });
    dragRef.current = {
      mode: 'resize',
      corner,
      single,
      groupBox,
      snapshot: cloneScheme(cur),
      startX: event.clientX,
      startY: event.clientY,
      rect: rc,
      W: rc.width,
      H: rc.height,
      selIds: ids,
      snaps,
      moved: false,
    };
  };

  const startRotate = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    event.preventDefault();
    const cur = getCur();
    const els = cur.scenes[sceneIdRef.current].elements;
    const ids = selectedRef.current.filter((id) => {
      const it = els.find((e) => e.id === id);
      return Boolean(it && it.visible && !it.locked);
    });
    if (ids.length === 0) return;
    const rc = canvasRef.current?.getBoundingClientRect();
    if (!rc) return;
    const snaps: Record<string, PageElement> = {};
    for (const it of els) if (ids.includes(it.id)) snaps[it.id] = { ...it };
    const single = ids.length === 1;
    let cx: number;
    let cy: number;
    if (single) {
      const snap = Object.values(snaps)[0];
      cx = (snap.x / 100) * rc.width;
      cy = (snap.y / 100) * rc.height;
    } else {
      const box = aabbOf(Object.values(snaps), { w: rc.width, h: rc.height });
      cx = box.x + box.w / 2;
      cy = box.y + box.h / 2;
    }
    const px = event.clientX - rc.left;
    const py = event.clientY - rc.top;
    const startAngle = (Math.atan2(py - cy, px - cx) * 180) / Math.PI;
    dragRef.current = {
      mode: 'rotate',
      single,
      centerX: cx,
      centerY: cy,
      startAngle,
      snapshot: cloneScheme(cur),
      startX: event.clientX,
      startY: event.clientY,
      rect: rc,
      W: rc.width,
      H: rc.height,
      selIds: ids,
      snaps,
      moved: false,
    };
  };

  const onCanvasPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const rc = canvasRef.current?.getBoundingClientRect();
    if (!rc) return;
    if (!event.shiftKey) setSelected([]);
    dragRef.current = {
      mode: 'marquee',
      startX: event.clientX,
      startY: event.clientY,
      rect: rc,
      baseSel: event.shiftKey ? selectedRef.current : [],
    };
  };

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      if (d.mode === 'marquee') {
        const x1 = d.startX - d.rect.left;
        const y1 = d.startY - d.rect.top;
        const x2 = event.clientX - d.rect.left;
        const y2 = event.clientY - d.rect.top;
        setMarquee({
          left: Math.min(x1, x2),
          top: Math.min(y1, y2),
          width: Math.abs(x2 - x1),
          height: Math.abs(y2 - y1),
        });
        return;
      }
      const cur = getCur();
      const els = cur.scenes[sceneIdRef.current].elements;
      const px = event.clientX - d.rect.left;
      const py = event.clientY - d.rect.top;

      if (d.mode === 'move') {
        let dxPct = ((event.clientX - d.startX) / d.W) * 100;
        let dyPct = ((event.clientY - d.startY) / d.H) * 100;
        if (event.shiftKey) {
          if (Math.abs(dxPct) >= Math.abs(dyPct)) dyPct = 0;
          else dxPct = 0;
        }
        if (dxPct !== 0 || dyPct !== 0) d.moved = true;
        const next = els.map((item) => {
          const snap = d.snaps[item.id];
          if (!snap) return item;
          return { ...item, x: snap.x + dxPct, y: snap.y + dyPct };
        });
        commitEls(next, '__live__');
        return;
      }

      if (d.mode === 'resize') {
        d.moved = true;
        if (d.single) {
          const snap = d.snaps[d.selIds[0]];
          if (!snap) return;
          const rad = (snap.rot * Math.PI) / 180;
          const cos = Math.cos(rad);
          const sin = Math.sin(rad);
          const cx = (snap.x / 100) * d.W;
          const cy = (snap.y / 100) * d.H;
          const dx = px - cx;
          const dy = py - cy;
          const lx = dx * cos + dy * sin;
          const ly = -dx * sin + dy * cos;
          const sx = d.corner.includes('e') ? 1 : -1;
          const sy = d.corner.includes('s') ? 1 : -1;
          const oldHw = ((snap.w / 100) * d.W) / 2;
          const oldHh = ((snap.h / 100) * d.H) / 2;
          let newHw = Math.max(10, lx * sx);
          let newHh = Math.max(10, ly * sy);
          if (event.shiftKey) {
            const s = Math.max(newHw / oldHw, newHh / oldHh);
            newHw = oldHw * s;
            newHh = oldHh * s;
          }
          const ddx = sx * newHw - sx * oldHw;
          const ddy = sy * newHh - sy * oldHh;
          const shiftX = ddx * cos - ddy * sin;
          const shiftY = ddx * sin + ddy * cos;
          const ncx = cx + shiftX;
          const ncy = cy + shiftY;
          const updated: PageElement = {
            ...snap,
            x: (ncx / d.W) * 100,
            y: (ncy / d.H) * 100,
            w: ((2 * newHw) / d.W) * 100,
            h: ((2 * newHh) / d.H) * 100,
          };
          commitEls(
            els.map((item) => (item.id === updated.id ? updated : item)),
            '__live__',
          );
          return;
        }
        const box = d.groupBox;
        if (!box) return;
        const sx = d.corner.includes('e') ? 1 : -1;
        const sy = d.corner.includes('s') ? 1 : -1;
        const anchorX = sx === 1 ? box.x : box.x + box.w;
        const anchorY = sy === 1 ? box.y : box.y + box.h;
        let newW = Math.max(24, (px - anchorX) * sx);
        let newH = Math.max(24, (py - anchorY) * sy);
        if (event.shiftKey) {
          const s = Math.max(newW / box.w, newH / box.h);
          newW = box.w * s;
          newH = box.h * s;
        }
        const fx = newW / box.w;
        const fy = newH / box.h;
        const next = els.map((item) => {
          const snap = d.snaps[item.id];
          if (!snap) return item;
          const cxp = (snap.x / 100) * d.W;
          const cyp = (snap.y / 100) * d.H;
          return {
            ...snap,
            x: ((anchorX + (cxp - anchorX) * fx) / d.W) * 100,
            y: ((anchorY + (cyp - anchorY) * fy) / d.H) * 100,
            w: snap.w * fx,
            h: snap.h * fy,
          };
        });
        commitEls(next, '__live__');
        return;
      }

      // rotate
      d.moved = true;
      const angle = (Math.atan2(py - d.centerY, px - d.centerX) * 180) / Math.PI;
      let delta = angle - d.startAngle;
      if (event.shiftKey) delta = Math.round(delta / 15) * 15;
      if (d.single) {
        const snap = d.snaps[d.selIds[0]];
        if (!snap) return;
        const updated = { ...snap, rot: snap.rot + delta };
        commitEls(
          els.map((item) => (item.id === updated.id ? updated : item)),
          '__live__',
        );
        return;
      }
      const rad = (delta * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const next = els.map((item) => {
        const snap = d.snaps[item.id];
        if (!snap) return item;
        const cxp = (snap.x / 100) * d.W;
        const cyp = (snap.y / 100) * d.H;
        const nx = d.centerX + (cxp - d.centerX) * cos - (cyp - d.centerY) * sin;
        const ny = d.centerY + (cxp - d.centerX) * sin + (cyp - d.centerY) * cos;
        return {
          ...snap,
          x: (nx / d.W) * 100,
          y: (ny / d.H) * 100,
          rot: snap.rot + delta,
        };
      });
      commitEls(next, '__live__');
    };

    const onUp = (event: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      dragRef.current = null;
      if (d.mode === 'marquee') {
        setMarquee(null);
        const x1 = Math.min(d.startX, event.clientX) - d.rect.left;
        const y1 = Math.min(d.startY, event.clientY) - d.rect.top;
        const x2 = Math.max(d.startX, event.clientX) - d.rect.left;
        const y2 = Math.max(d.startY, event.clientY) - d.rect.top;
        if (x2 - x1 < 3 && y2 - y1 < 3) return;
        const cur = getCur();
        const els = cur.scenes[sceneIdRef.current].elements;
        const hits = els
          .filter((item) => {
            if (!item.visible) return false;
            const cxp = (item.x / 100) * d.rect.width;
            const cyp = (item.y / 100) * d.rect.height;
            return cxp >= x1 && cxp <= x2 && cyp >= y1 && cyp <= y2;
          })
          .map((item) => item.id);
        setSelected(Array.from(new Set([...d.baseSel, ...hits])));
        return;
      }
      if (d.moved) {
        setPast((p) => [...p, d.snapshot].slice(-80));
        setFuture([]);
        editRef.current = { key: '', time: 0 };
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [commitEls, getCur]);

  /* ---- 键盘快捷键 ---- */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      const mod = event.ctrlKey || event.metaKey;
      if (mod && event.key.toLowerCase() === 'z') {
        if (typing) return;
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && event.key.toLowerCase() === 'y') {
        if (typing) return;
        event.preventDefault();
        redo();
        return;
      }
      if (typing) return;
      if (event.key === 'Escape') {
        setSelected([]);
        return;
      }
      if (mod && event.key.toLowerCase() === 'd') {
        event.preventDefault();
        duplicateSelected();
        return;
      }
      if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault();
        removeSelected();
        return;
      }
      if (event.key.startsWith('Arrow') && selectedRef.current.length > 0) {
        event.preventDefault();
        const step = event.shiftKey ? 1 : 0.2;
        const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
        const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
        replaceSelected(
          (item) => (item.locked ? item : { ...item, x: item.x + dx, y: item.y + dy }),
          `nudge:${selectedRef.current.join(',')}`,
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [duplicateSelected, redo, removeSelected, replaceSelected, undo]);

  /* ================================================================ */
  /* 面板操作                                                          */
  /* ================================================================ */

  const addElement = (template: PaletteItem) => {
    const cur = getCur();
    const els = cur.scenes[sceneIdRef.current].elements;
    const base = template.make();
    const maxZ = els.reduce((m, item) => Math.max(m, item.z), 0);
    const n = els.length;
    const next: PageElement = {
      ...base,
      x: Math.min(92, Math.max(8, base.x + ((n * 3) % 13) - 4)),
      y: Math.min(92, Math.max(8, base.y + ((n * 4) % 15) - 5)),
      z: Math.max(base.z, maxZ + 1),
      label: els.some((item) => item.label === base.label) ? `${base.label} ${n + 1}` : base.label,
    };
    commitEls([...els, next]);
    setSelected([next.id]);
    notify(`已添加「${next.label}」，可以直接拖动摆位置。`);
  };

  const alignSelected = (mode: 'cx' | 'cy' | 'left' | 'right' | 'top' | 'bottom' | 'distX' | 'distY') => {
    const cur = getCur();
    const els = cur.scenes[sceneIdRef.current].elements;
    const ids = new Set(selectedRef.current);
    const sel = els.filter((item) => ids.has(item.id) && !item.locked);
    if (sel.length < 2) return;
    const patch = new Map<string, Partial<PageElement>>();
    if (mode === 'cx') {
      const avg = sel.reduce((s, e) => s + e.x, 0) / sel.length;
      sel.forEach((e) => patch.set(e.id, { x: avg }));
    } else if (mode === 'cy') {
      const avg = sel.reduce((s, e) => s + e.y, 0) / sel.length;
      sel.forEach((e) => patch.set(e.id, { y: avg }));
    } else if (mode === 'left') {
      const m = Math.min(...sel.map((e) => e.x - e.w / 2));
      sel.forEach((e) => patch.set(e.id, { x: m + e.w / 2 }));
    } else if (mode === 'right') {
      const m = Math.max(...sel.map((e) => e.x + e.w / 2));
      sel.forEach((e) => patch.set(e.id, { x: m - e.w / 2 }));
    } else if (mode === 'top') {
      const m = Math.min(...sel.map((e) => e.y - e.h / 2));
      sel.forEach((e) => patch.set(e.id, { y: m + e.h / 2 }));
    } else if (mode === 'bottom') {
      const m = Math.max(...sel.map((e) => e.y + e.h / 2));
      sel.forEach((e) => patch.set(e.id, { y: m - e.h / 2 }));
    } else if (mode === 'distX' || mode === 'distY') {
      const key = mode === 'distX' ? 'x' : 'y';
      const sorted = [...sel].sort((a, b) => a[key] - b[key]);
      const first = sorted[0][key];
      const last = sorted[sorted.length - 1][key];
      sorted.forEach((e, i) => {
        if (i === 0 || i === sorted.length - 1) return;
        const v = first + ((last - first) * i) / (sorted.length - 1);
        patch.set(e.id, mode === 'distX' ? { x: v } : { y: v });
      });
    }
    commitEls(els.map((item) => (patch.has(item.id) ? { ...item, ...patch.get(item.id) } : item)));
  };

  const flipSelected = (axis: 'x' | 'y') => {
    const cur = getCur();
    const els = cur.scenes[sceneIdRef.current].elements;
    const ids = new Set(selectedRef.current);
    const sel = els.filter((item) => ids.has(item.id) && !item.locked);
    if (sel.length === 0) return;
    const flipped = flipElements(els, sel, RATIOS[cur.ratio], axis);
    commitEls(flipped);
    notify(axis === 'x' ? '已把选中的元素水平翻转。' : '已把选中的元素垂直翻转。');
  };

  const setZMode = (mode: 'back' | 'down' | 'up' | 'front') => {
    const cur = getCur();
    const els = cur.scenes[sceneIdRef.current].elements;
    const ids = new Set(selectedRef.current);
    if (ids.size === 0) return;
    const zs = els.map((item) => item.z);
    const minZ = Math.min(...zs);
    const maxZ = Math.max(...zs);
    const next = els.map((item) => {
      if (!ids.has(item.id)) return item;
      if (mode === 'back') return { ...item, z: minZ - 1 };
      if (mode === 'front') return { ...item, z: maxZ + 1 };
      if (mode === 'down') return { ...item, z: item.z - 1 };
      return { ...item, z: item.z + 1 };
    });
    commitEls(next);
  };

  const explode = () => {
    const cur = getCur();
    if (selectedRef.current.length !== 1) return;
    const id = selectedRef.current[0];
    const els = cur.scenes[sceneIdRef.current].elements;
    const target = els.find((item) => item.id === id && item.kind === 'spread');
    if (!target) return;
    const cards = explodeSpread(cur, target);
    commitEls([...els.filter((item) => item.id !== target.id), ...cards]);
    setSelected(cards.map((c) => c.id));
    notify(`已拆成 ${cards.length} 张独立牌：可以单独变换，也可以框选/按住 Shift 多选后一起变换。`);
  };

  const merge = () => {
    const cur = getCur();
    const els = cur.scenes[sceneIdRef.current].elements;
    const ids = new Set(selectedRef.current);
    const firstGroup = els.find((item) => ids.has(item.id) && item.kind === 'card' && item.groupId)?.groupId;
    if (!firstGroup) return;
    const cards = els.filter((item) => item.kind === 'card' && item.groupId === firstGroup);
    const merged = mergeCardGroup(cur, cards);
    if (!merged) return;
    const removeIds = new Set(merged.removeIds);
    const spreadName = SPREAD_BY_ID[merged.spread.spreadId ?? 'three']?.name ?? '时间之流';
    commitScheme({
      scenes: {
        ...cur.scenes,
        [sceneIdRef.current]: { elements: [...els.filter((item) => !removeIds.has(item.id)), merged.spread] },
      },
      spreadLayouts: { ...(cur.spreadLayouts ?? {}), [merged.spread.id]: merged.layoutsBySpread },
    });
    setSelected([merged.spread.id]);
    notify(`已把这一组合并回整组牌阵，并在「${SCENE_LABEL[sceneIdRef.current]}」场景单独保存了「${spreadName}」的微调；其他牌阵不受影响。`);
  };

  const resetSpreadLayout = (elementId: string, spreadId: string) => {
    const cur = getCur();
    const existing = cur.spreadLayouts ?? {};
    const bySpread = { ...(existing[elementId] ?? {}) };
    if (!(spreadId in bySpread)) return;
    delete bySpread[spreadId];
    const next: SpreadLayoutMap = { ...existing };
    if (Object.keys(bySpread).length > 0) next[elementId] = bySpread;
    else delete next[elementId];
    commitScheme({ spreadLayouts: next });
    notify(`已把「${SCENE_LABEL[sceneIdRef.current]}」场景里的「${SPREAD_BY_ID[spreadId]?.name ?? ''}」恢复为默认模板布局；其他牌阵不受影响。`);
  };

  /* ---- 方案管理 ---- */
  const forkScheme = (blank: boolean) => {
    const cur = getCur();
    const now = Date.now();
    const base = blank ? makeBlankScheme() : cloneScheme(cur);
    const next: PageLayoutScheme = {
      ...base,
      id: uid('scheme'),
      name: blank ? '空白方案' : `${cur.name} · 副本`.slice(0, 40),
      createdAt: now,
      updatedAt: now,
    };
    setSchemes((list) => [...list, next]);
    switchScheme(next.id);
    notify(blank ? '已新建空白方案。' : `已复制为「${next.name}」。`);
  };

  const deleteScheme = (id: string) => {
    if (schemesRef.current.length <= 1) {
      notify('至少要保留一个方案，不能删除最后一个。', 'err');
      return;
    }
    const target = schemesRef.current.find((s) => s.id === id);
    if (!target) return;
    if (!window.confirm(`确定删除方案「${target.name}」吗？删除后无法恢复。`)) return;
    const rest = schemesRef.current.filter((s) => s.id !== id);
    setSchemes(rest);
    if (id === activeIdRef.current) switchScheme(rest[0].id);
    notify(`已删除方案「${target.name}」。`);
  };

  const exportScheme = () => {
    const cur = getCur();
    const payload = {
      format: 'fateloom-page-layout',
      version: 1,
      exportedAt: Date.now(),
      scheme: cur,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${cur.name.replace(/[\\/:*?"<>|]/g, '_')}.layout.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    notify(`已导出方案「${cur.name}」的 JSON 文件。`);
  };

  const importScheme = async (file: File) => {
    try {
      const text = await file.text();
      const raw: unknown = JSON.parse(text);
      const candidates: unknown[] = Array.isArray(raw)
        ? raw
        : raw && typeof raw === 'object' && Array.isArray((raw as { schemes?: unknown[] }).schemes)
          ? (raw as { schemes: unknown[] }).schemes
          : raw && typeof raw === 'object' && 'scheme' in raw
            ? [(raw as { scheme: unknown }).scheme]
            : [raw];
      const incoming = candidates
        .map((item) => safeParseScheme(item))
        .filter((item): item is PageLayoutScheme => Boolean(item));
      if (incoming.length === 0) {
        notify('导入失败：文件不是有效的页面布局方案 JSON。', 'err');
        return;
      }
      const existing = schemesRef.current;
      const taken = new Set(existing.map((s) => s.id));
      const now = Date.now();
      const added: PageLayoutScheme[] = incoming.map((scheme) => {
        const id = taken.has(scheme.id) ? uid('scheme') : scheme.id;
        taken.add(id);
        return {
          ...scheme,
          id,
          name: taken.has(scheme.name) || existing.some((s) => s.name === scheme.name) ? `${scheme.name}（导入）` : scheme.name,
          updatedAt: now,
        };
      });
      setSchemes((list) => [...list, ...added]);
      switchScheme(added[0].id);
      notify(`已导入 ${added.length} 套方案，并切换到「${added[0].name}」。`);
    } catch (error) {
      notify(`导入失败：${error instanceof Error ? error.message : 'JSON 读取错误'}`, 'err');
    }
  };

  const saveNow = () => {
    const ok = persistSchemes(schemesRef.current);
    saveActiveSchemeId(activeIdRef.current);
    if (ok) {
      setSavedAt(new Date().toLocaleTimeString('zh-CN', { hour12: false }));
      notify('方案已保存到本机浏览器（localStorage）。');
    } else {
      notify('保存失败：浏览器本地存储空间不足。请先导出 JSON 备份。', 'err');
    }
  };

  const resetCurrentScene = () => {
    if (!window.confirm('把当前场景恢复成默认初稿吗？当前场景里你摆好的元素和牌阵微调会被替换（仍可撤销）。')) return;
    const sceneIdNow = sceneIdRef.current;
    const cur = getCur();
    const oldEls = cur.scenes[sceneIdNow].elements;
    const templateEls = makeDefaultScheme().scenes[sceneIdNow].elements.map((item) => ({ ...item }));
    const nextLayouts: SpreadLayoutMap = { ...(cur.spreadLayouts ?? {}) };
    for (const item of oldEls) {
      if (item.kind === 'spread') delete nextLayouts[item.id];
      if (item.groupId) delete nextLayouts[item.groupId];
    }
    commitScheme({
      scenes: { ...cur.scenes, [sceneIdNow]: { elements: templateEls } },
      spreadLayouts: nextLayouts,
    });
    setSelected([]);
    notify(`已把「${SCENE_LABEL[sceneIdNow]}」场景恢复为默认初稿（该场景的牌阵微调一并清除，其他场景不受影响）。`);
  };

  /* ================================================================ */
  /* 渲染                                                              */
  /* ================================================================ */

  const sorted = useMemo(() => [...scene.elements].sort((a, b) => a.z - b.z), [scene.elements]);
  const selEls = useMemo(() => scene.elements.filter((item) => selected.includes(item.id)), [scene.elements, selected]);
  const selSingle = selEls.length === 1 ? selEls[0] : null;
  const visibleSel = selEls.filter((item) => item.visible);
  const hiddenCount = scene.elements.filter((item) => !item.visible).length;
  const lockedCount = scene.elements.filter((item) => item.locked).length;

  const multiBoxPct = useMemo(() => {
    if (visibleSel.length < 2) return null;
    const box = aabbOf(visibleSel, frame);
    return {
      left: (box.x / frame.w) * 100,
      top: (box.y / frame.h) * 100,
      width: (box.w / frame.w) * 100,
      height: (box.h / frame.h) * 100,
    };
  }, [visibleSel, frame]);

  const selectedCardsSameGroup = useMemo(() => {
    if (selEls.length === 0) return false;
    if (!selEls.every((item) => item.kind === 'card' && item.groupId)) return false;
    return new Set(selEls.map((item) => item.groupId)).size === 1;
  }, [selEls]);

  const selAllLocked = selEls.length > 0 && selEls.every((item) => item.locked);

  const layerRow = (item: PageElement) => {
    const isSel = selected.includes(item.id);
    return (
      <div
        key={item.id}
        className={`le-layer ${isSel ? 'is-selected' : ''} ${item.visible ? '' : 'is-hidden'} ${item.locked ? 'is-locked' : ''}`}
        data-testid={`le-layer-${item.id}`}
        data-selected={isSel ? 'true' : 'false'}
        onClick={(event) => {
          if (event.shiftKey) {
            setSelected((prev) => (prev.includes(item.id) ? prev.filter((id) => id !== item.id) : [...prev, item.id]));
          } else {
            setSelected([item.id]);
          }
        }}
      >
        <button
          type="button"
          className="le-mini"
          title={item.visible ? '隐藏' : '显示'}
          data-testid={`le-eye-${item.id}`}
          onClick={(event) => {
            event.stopPropagation();
            patchEl(item.id, { visible: !item.visible });
          }}
        >
          <Icon name={item.visible ? 'eye' : 'eyeOff'} />
        </button>
        <button
          type="button"
          className={`le-mini ${item.locked ? 'is-on' : ''}`}
          title={item.locked ? '解锁' : '锁定'}
          data-testid={`le-lock-${item.id}`}
          onClick={(event) => {
            event.stopPropagation();
            patchEl(item.id, { locked: !item.locked });
          }}
        >
          <Icon name="lock" />
        </button>
        <span className="le-layer-text">
          <strong>{item.label}</strong>
          <small>
            {KIND_LABEL[item.kind]} · z {item.z}
          </small>
        </span>
      </div>
    );
  };

  let inspector: ReactNode;
  if (selSingle) {
    const item = selSingle;
    const hasText = item.kind === 'text' || item.kind === 'button' || item.kind === 'panel' || item.kind === 'guide';
    const card = TAROT_BY_ID[anyCardId(item.cardId)];
    inspector = (
      <div className="le-inspector" data-testid="le-inspector">
        <div className="le-insp-head">
          <span className="le-kind-chip">{KIND_LABEL[item.kind]}</span>
          {item.locked && <span className="le-lock-chip">已锁定</span>}
        </div>
        <label className="le-field">
          <span>元素名称（只影响图层列表）</span>
          <input
            type="text"
            value={item.label}
            data-testid="le-prop-label"
            onChange={(event) => patchEl(item.id, { label: event.target.value }, `label:${item.id}`)}
          />
        </label>

        {hasText && (
          <>
            <label className="le-field">
              <span>{item.kind === 'panel' && item.variant === 'nav' ? '按钮文字（用空格分隔）' : '文字内容'}</span>
              <input
                ref={textInputRef}
                type="text"
                value={item.text}
                data-testid="le-prop-text"
                onChange={(event) => patchEl(item.id, { text: event.target.value }, `text:${item.id}`)}
              />
            </label>
            {item.kind !== 'button' && (
              <label className="le-field">
                <span>
                  {item.kind === 'panel' && item.variant === 'tray'
                    ? '说明小字'
                    : item.kind === 'guide'
                      ? '名字'
                      : item.kind === 'panel' && item.variant === 'question'
                        ? '牌阵 / 张数标签'
                        : item.kind === 'panel' && item.variant === 'ai'
                          ? '小标题'
                          : '副标题 / 英文'}
                </span>
                <input
                  type="text"
                  value={item.sub}
                  data-testid="le-prop-sub"
                  onChange={(event) => patchEl(item.id, { sub: event.target.value }, `sub:${item.id}`)}
                />
              </label>
            )}
          </>
        )}

        {item.kind === 'panel' && (
          <label className="le-field">
            <span>面板样式</span>
            <select
              value={(item.variant as PanelVariant | undefined) ?? 'question'}
              data-testid="le-prop-variant"
              onChange={(event) => patchEl(item.id, { variant: event.target.value })}
            >
              {PANEL_VARIANTS.map((v) => (
                <option key={v.value} value={v.value}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>
        )}

        {item.kind === 'decor' && (
          <label className="le-field">
            <span>装饰图案</span>
            <select
              value={item.variant ?? 'deco_moon'}
              data-testid="le-prop-variant"
              onChange={(event) => patchEl(item.id, { variant: event.target.value })}
            >
              {DECOR_ITEMS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
        )}

        {item.kind === 'spread' && (() => {
          const spreadIdNow = item.spreadId ?? 'three';
          const savedForSpread = getSpreadLayout(safeCurScheme, item.id, spreadIdNow);
          const activeLayout = resolveSpreadSlotLayout(safeCurScheme, item);
          const spreadName = SPREAD_BY_ID[spreadIdNow]?.name ?? '';
          return (
            <div className="le-card-box">
              <label className="le-field">
                <span>牌阵模板（示例牌位）</span>
                <select
                  value={spreadIdNow}
                  data-testid="le-prop-spread"
                  onChange={(event) => patchEl(item.id, { spreadId: event.target.value, label: `牌阵（${SPREAD_BY_ID[event.target.value]?.name ?? ''}）` })}
                >
                  {SPREADS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} · {s.count} 张
                    </option>
                  ))}
                </select>
              </label>
              <div className="le-inline">
                <label className="le-check">
                  <input type="checkbox" checked={Boolean(item.faceUp)} data-testid="le-prop-faceup" onChange={(event) => patchEl(item.id, { faceUp: event.target.checked })} />
                  <span>预览时翻开牌面</span>
                </label>
                <label className="le-field le-field--inline">
                  <span>牌背</span>
                  <select value={item.deckBack ?? 'i'} data-testid="le-prop-deckback" onChange={(event) => patchEl(item.id, { deckBack: event.target.value as DeckBackKey })}>
                    <option value="i">牌背 I · 鎏金月</option>
                    <option value="ii">牌背 II · 银月</option>
                  </select>
                </label>
              </div>
              <p className="le-tip">
                当前是「整组牌阵」模式：拖动/缩放/旋转会把整个牌阵当一块。拆开调整并合并后，微调只保存在当前场景的这套牌阵里；切换上面的牌阵模板会显示各自保存的布局，不会互相覆盖。
              </p>
              <p className="le-tip" data-testid="le-spread-layout-status" data-custom={activeLayout ? 'true' : 'false'}>
                {activeLayout
                  ? `当前「${spreadName}」在「${SCENE_LABEL[sceneId]}」场景已保存自定义微调（${activeLayout.length} 张牌）。`
                  : savedForSpread
                    ? '检测到当前牌阵的旧微调张数与模板不一致，已暂时按默认模板显示；可以恢复默认后重新微调。'
                    : `当前「${spreadName}」在「${SCENE_LABEL[sceneId]}」场景使用默认模板布局。`}
              </p>
              {savedForSpread && (
                <button
                  type="button"
                  className="le-btn le-btn--sm le-btn--wide"
                  data-testid="le-spread-reset"
                  onClick={() => resetSpreadLayout(item.id, spreadIdNow)}
                >
                  恢复当前牌阵默认布局
                </button>
              )}
              <button type="button" className="le-btn le-btn--gold le-btn--wide" data-testid="le-explode" onClick={explode}>
                <Icon name="cards" />
                拆成单张牌（各自变换 / 可多选）
              </button>
            </div>
          );
        })()}

        {item.kind === 'card' && (
          <div className="le-card-box">
            <div className="le-inline">
              <label className="le-check">
                <input type="checkbox" checked={Boolean(item.faceUp)} data-testid="le-prop-faceup" onChange={(event) => patchEl(item.id, { faceUp: event.target.checked })} />
                <span>正面朝上</span>
              </label>
              {item.faceUp && (
                <label className="le-check">
                  <input type="checkbox" checked={Boolean(item.reversed)} data-testid="le-prop-reversed" onChange={(event) => patchEl(item.id, { reversed: event.target.checked })} />
                  <span>逆位（旋转 180°）</span>
                </label>
              )}
            </div>
            {item.faceUp && (
              <label className="le-field">
                <span>示例牌面（用当前牌组里的这张牌预览）</span>
                <select
                  value={card.id}
                  data-testid="le-prop-card"
                  onChange={(event) => patchEl(item.id, { cardId: event.target.value })}
                >
                  {ALL_CARD_IDS.map((id) => (
                    <option key={id} value={id}>
                      {TAROT_BY_ID[id].nameZh} · {TAROT_BY_ID[id].nameEn}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="le-field le-field--inline">
              <span>牌背样式</span>
              <select value={item.deckBack ?? 'i'} data-testid="le-prop-deckback" onChange={(event) => patchEl(item.id, { deckBack: event.target.value as DeckBackKey })}>
                <option value="i">牌背 I · 鎏金月</option>
                <option value="ii">牌背 II · 银月</option>
              </select>
            </label>
            {item.groupId && (
              <>
                <p className="le-tip">这张牌来自拆开的牌阵。按住 Shift 点选同组其它牌，或用框选多选，再合并回整组。</p>
                <button type="button" className="le-btn le-btn--wide" data-testid="le-merge" onClick={merge}>
                  <Icon name="refresh" />
                  把这组牌合并回整组牌阵
                </button>
              </>
            )}
          </div>
        )}

        {item.kind === 'cardbox' && (
          <p className="le-tip">牌盒预览跟随「牌组库」当前牌背；正式界面里点击牌盒会向下滑出抽屉。</p>
        )}
        {item.kind === 'mascot' || item.kind === 'decor' ? (
          <p className="le-tip">没有文字属性，可以直接拖拽、缩放、旋转和调透明度。</p>
        ) : null}

        <div className="le-group">
          <h4>位置与大小（画布百分比）</h4>
          <div className="le-grid2">
            <NumField label="X 中心" value={item.x} suffix="%" onChange={(v) => patchEl(item.id, { x: v }, `x:${item.id}`)} testId="le-x" />
            <NumField label="Y 中心" value={item.y} suffix="%" onChange={(v) => patchEl(item.id, { y: v }, `y:${item.id}`)} testId="le-y" />
            <NumField label="宽" value={item.w} min={0.6} suffix="%" onChange={(v) => patchEl(item.id, { w: v }, `w:${item.id}`)} testId="le-w" />
            <NumField label="高" value={item.h} min={0.6} suffix="%" onChange={(v) => patchEl(item.id, { h: v }, `h:${item.id}`)} testId="le-h" />
            <NumField label="旋转" value={item.rot} step={1} suffix="°" onChange={(v) => patchEl(item.id, { rot: v }, `rot:${item.id}`)} testId="le-rot" />
            <NumField
              label="透明度"
              value={Math.round(item.opacity * 100)}
              step={1}
              min={5}
              max={100}
              suffix="%"
              onChange={(v) => patchEl(item.id, { opacity: v / 100 }, `opacity:${item.id}`)}
              testId="le-opacity"
            />
          </div>
          <div className="le-btn-row">
            <button type="button" className="le-btn le-btn--sm" onClick={() => patchEl(item.id, { x: 50 })}>
              水平居中
            </button>
            <button type="button" className="le-btn le-btn--sm" onClick={() => patchEl(item.id, { y: 50 })}>
              垂直居中
            </button>
          </div>
        </div>

        <div className="le-group">
          <h4>层级（数字越大越靠前）</h4>
          <div className="le-zrow">
            <NumField label="Z" value={item.z} step={1} onChange={(v) => patchEl(item.id, { z: v }, `z:${item.id}`)} testId="le-z" />
            <div className="le-btn-row">
              <button type="button" className="le-btn le-btn--xs" onClick={() => setZMode('back')}>置底</button>
              <button type="button" className="le-btn le-btn--xs" onClick={() => setZMode('down')}>下移</button>
              <button type="button" className="le-btn le-btn--xs" onClick={() => setZMode('up')}>上移</button>
              <button type="button" className="le-btn le-btn--xs" onClick={() => setZMode('front')}>置顶</button>
            </div>
          </div>
        </div>

        <div className="le-group">
          <h4>显示 / 翻转</h4>
          <div className="le-check-row">
            <label className="le-check">
              <input type="checkbox" checked={item.visible} data-testid="le-prop-visible" onChange={(event) => patchEl(item.id, { visible: event.target.checked })} />
              <span>显示在画面里</span>
            </label>
            <label className="le-check">
              <input type="checkbox" checked={item.locked} data-testid="le-prop-locked" onChange={(event) => patchEl(item.id, { locked: event.target.checked })} />
              <span>锁定（不能拖动/缩放）</span>
            </label>
          </div>
          <div className="le-btn-row">
            <button type="button" className="le-btn le-btn--sm" data-testid="le-flip-x" onClick={() => flipSelected('x')}>
              水平翻转 {item.flipX ? '✓' : ''}
            </button>
            <button type="button" className="le-btn le-btn--sm" data-testid="le-flip-y" onClick={() => flipSelected('y')}>
              垂直翻转 {item.flipY ? '✓' : ''}
            </button>
            {(item.flipX || item.flipY) && (
              <button type="button" className="le-btn le-btn--sm le-btn--ghost" onClick={() => patchEl(item.id, { flipX: false, flipY: false })}>
                还原翻转
              </button>
            )}
          </div>
        </div>

        <div className="le-btn-row le-btn-row--foot">
          <button type="button" className="le-btn le-btn--sm" data-testid="le-duplicate" onClick={duplicateSelected}>
            <Icon name="copy" />
            复制一份
          </button>
          <button type="button" className="le-btn le-btn--sm le-btn--danger" data-testid="le-delete" disabled={item.locked} onClick={removeSelected}>
            <Icon name="trash" />
            删除元素
          </button>
        </div>
      </div>
    );
  } else if (selEls.length > 1) {
    inspector = (
      <div className="le-inspector" data-testid="le-inspector">
        <div className="le-insp-head">
          <span className="le-kind-chip">已选 {selEls.length} 个元素</span>
          {selAllLocked && <span className="le-lock-chip">全部已锁定</span>}
        </div>
        <p className="le-tip">
          拖动任一选中的元素可以整体移动；拖包围框四角可以整组缩放；拖上方圆点可以整组旋转（按住 Shift
          每 15° 吸附）。下方按钮可以做对齐和整组翻转。
        </p>
        {selectedCardsSameGroup && (
          <button type="button" className="le-btn le-btn--gold le-btn--wide" data-testid="le-merge" onClick={merge}>
            <Icon name="refresh" />
            合并为整组牌阵
          </button>
        )}
        <div className="le-group">
          <h4>对齐（以所选元素为基准）</h4>
          <div className="le-btn-grid2">
            <button type="button" className="le-btn le-btn--sm" data-testid="le-align-cx" onClick={() => alignSelected('cx')}>左右居中（同一竖轴）</button>
            <button type="button" className="le-btn le-btn--sm" data-testid="le-align-cy" onClick={() => alignSelected('cy')}>上下居中（同一横轴）</button>
            <button type="button" className="le-btn le-btn--sm" onClick={() => alignSelected('left')}>左边缘对齐</button>
            <button type="button" className="le-btn le-btn--sm" onClick={() => alignSelected('right')}>右边缘对齐</button>
            <button type="button" className="le-btn le-btn--sm" onClick={() => alignSelected('top')}>顶边缘对齐</button>
            <button type="button" className="le-btn le-btn--sm" onClick={() => alignSelected('bottom')}>底边缘对齐</button>
            <button type="button" className="le-btn le-btn--sm" onClick={() => alignSelected('distX')}>水平等距分布</button>
            <button type="button" className="le-btn le-btn--sm" onClick={() => alignSelected('distY')}>垂直等距分布</button>
          </div>
        </div>
        <div className="le-group">
          <h4>整组变换</h4>
          <div className="le-btn-row">
            <button type="button" className="le-btn le-btn--sm" data-testid="le-flip-x" onClick={() => flipSelected('x')}>
              整组水平翻转
            </button>
            <button type="button" className="le-btn le-btn--sm" data-testid="le-flip-y" onClick={() => flipSelected('y')}>
              整组垂直翻转
            </button>
          </div>
          <p className="le-tip">箭头键可微调位置（每次 0.2%，Shift+箭头每次 1%）。</p>
        </div>
        <div className="le-group">
          <h4>显示 / 锁定 / 删除</h4>
          <div className="le-btn-row">
            <button type="button" className="le-btn le-btn--sm" onClick={() => replaceSelected((it) => ({ ...it, visible: true }))}>全部显示</button>
            <button type="button" className="le-btn le-btn--sm" onClick={() => replaceSelected((it) => ({ ...it, visible: false }))}>全部隐藏</button>
            <button type="button" className="le-btn le-btn--sm" onClick={() => replaceSelected((it) => ({ ...it, locked: false }))}>全部解锁</button>
          </div>
          <div className="le-btn-row le-btn-row--foot">
            <button type="button" className="le-btn le-btn--sm" data-testid="le-duplicate" onClick={duplicateSelected}>
              <Icon name="copy" />
              复制所选
            </button>
            <button type="button" className="le-btn le-btn--sm le-btn--danger" data-testid="le-delete" onClick={removeSelected}>
              <Icon name="trash" />
              删除所选（锁定的保留）
            </button>
          </div>
        </div>
      </div>
    );
  } else {
    inspector = (
      <div className="le-inspector le-inspector--empty" data-testid="le-inspector">
        <div className="le-empty-mark">✦</div>
        <h3>先点画布上的元素</h3>
        <p>
          点一下选中，<kbd>Shift</kbd> + 点选可多选，空白处拖一个框也能多选。选中后这里会出现文字、位置、大小、旋转、层级、翻转等属性。
        </p>
        <ul className="le-tips">
          <li><b>拖动</b>：移动元素；<kbd>Shift</kbd> 约束为水平/垂直。</li>
          <li><b>四角手柄</b>：自由缩放；<kbd>Shift</kbd> 等比缩放。</li>
          <li><b>上方圆点</b>：旋转；<kbd>Shift</kbd> 每 15° 吸附。</li>
          <li><b>双击文字类元素</b>：直接跳到文字输入框。</li>
          <li><b>Delete</b> 删除，<b>Ctrl+Z</b> 撤销，<kbd>Ctrl+D</kbd> 复制。</li>
          <li><b>牌阵</b>：选中后右侧可在「整组」与「单卡」之间切换。</li>
        </ul>
        <div className="le-stat">
          <span>当前场景：{SCENE_LABEL[sceneId]}</span>
          <span>元素 {scene.elements.length} 个（隐藏 {hiddenCount} · 锁定 {lockedCount}）</span>
          <span>画框比例 {safeCurScheme.ratio} · 安全区 {safeCurScheme.safeInset}%</span>
        </div>
      </div>
    );
  }

  return (
    <div className="le-app" data-testid="le-app">
      <header className="le-top">
        <div className="le-brand">
          <span className="le-brand-mark">✦</span>
          <div>
            <strong>页面布局编辑器</strong>
            <small>DEV ONLY · 仅开发讨论用，正式游戏里没有入口（地址加 ?dev=layout）</small>
          </div>
        </div>
        <nav className="le-scenes" aria-label="编辑的界面状态">
          {SCENE_IDS.map((id) => (
            <button
              key={id}
              type="button"
              className={`le-scene-btn ${sceneId === id ? 'is-active' : ''}`}
              data-testid={`le-scene-${id}`}
              aria-pressed={sceneId === id}
              onClick={() => switchScene(id)}
            >
              {SCENE_LABEL[id]}
              <small>{safeCurScheme.scenes[id].elements.length} 个元素</small>
            </button>
          ))}
        </nav>
        <div className="le-actions">
          <span className="le-saved" data-testid="le-saved">
            {savedAt ? `已自动保存 ${savedAt}` : '正在读取…'}
          </span>
          <button type="button" className="le-btn le-btn--icon" title="撤销 (Ctrl+Z)" data-testid="le-undo" disabled={past.length === 0} onClick={undo}>
            <Icon name="chevronLeft" />
            撤销
          </button>
          <button type="button" className="le-btn le-btn--icon" title="重做 (Ctrl+Y)" data-testid="le-redo" disabled={future.length === 0} onClick={redo}>
            重做
            <Icon name="chevronRight" />
          </button>
          <button type="button" className="le-btn le-btn--gold" data-testid="le-save" onClick={saveNow}>
            <Icon name="check" />
            保存方案
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            className="le-hidden-input"
            data-testid="le-import-input"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void importScheme(file);
              event.target.value = '';
            }}
          />
          <button type="button" className="le-btn" data-testid="le-import" onClick={() => importInputRef.current?.click()}>
            <Icon name="arrowUp" />
            导入 JSON
          </button>
          <button type="button" className="le-btn" data-testid="le-export" onClick={exportScheme}>
            <Icon name="arrowDown" />
            导出 JSON
          </button>
          <button type="button" className="le-btn le-btn--ghost" data-testid="le-back-game" onClick={() => { window.location.href = window.location.pathname; }}>
            回到游戏
          </button>
        </div>
      </header>

      <div className="le-body">
        {/* ---------------- 左侧：方案 / 添加 / 图层 ---------------- */}
        <aside className="le-left">
          <section className="le-side-sec">
            <h3>布局方案</h3>
            <label className="le-field">
              <span>当前方案名称</span>
              <input
                type="text"
                value={safeCurScheme.name}
                maxLength={40}
                data-testid="le-scheme-name"
                onChange={(event) => patchScheme({ name: event.target.value }, 'scheme-name')}
              />
            </label>
            <div className="le-scheme-list" data-testid="le-scheme-list">
              {schemes.map((s) => {
                const active = s.id === safeCurScheme.id;
                const count = SCENE_IDS.reduce((sum, id) => sum + s.scenes[id].elements.length, 0);
                return (
                  <div key={s.id} className={`le-scheme-row ${active ? 'is-active' : ''}`} data-testid={`le-scheme-${s.id}`} data-active={active ? 'true' : 'false'}>
                    <button type="button" className="le-scheme-pick" onClick={() => switchScheme(s.id)}>
                      <strong>{s.name || '未命名方案'}</strong>
                      <small>
                        {s.ratio} · {count} 个元素 · {new Date(s.updatedAt).toLocaleTimeString('zh-CN', { hour12: false })}
                      </small>
                    </button>
                    <button
                      type="button"
                      className="le-mini le-mini--danger"
                      title="删除方案"
                      data-testid={`le-scheme-del-${s.id}`}
                      onClick={() => deleteScheme(s.id)}
                    >
                      <Icon name="trash" />
                    </button>
                  </div>
                );
              })}
            </div>
            <div className="le-btn-row">
              <button type="button" className="le-btn le-btn--sm" data-testid="le-fork-scheme" onClick={() => forkScheme(false)}>
                <Icon name="copy" />
                复制为另一套
              </button>
              <button type="button" className="le-btn le-btn--sm" data-testid="le-blank-scheme" onClick={() => forkScheme(true)}>
                <Icon name="plus" />
                新建空白
              </button>
            </div>
            <label className="le-field">
              <span>方案备注（给自己/开发看的说明）</span>
              <textarea
                rows={3}
                value={safeCurScheme.notes}
                data-testid="le-scheme-notes"
                onChange={(event) => patchScheme({ notes: event.target.value }, 'scheme-notes')}
              />
            </label>
          </section>

          <section className="le-side-sec">
            <h3>添加元素到「{SCENE_LABEL[sceneId]}」</h3>
            <div className="le-palette">
              {PALETTE.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className="le-palette-btn"
                  data-testid={`le-add-${item.key}`}
                  title={`添加：${item.label}`}
                  onClick={() => addElement(item)}
                >
                  <Icon name={item.icon} />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="le-side-sec le-side-sec--grow">
            <h3>
              图层 <small>{scene.elements.length} 个 · 上层在前</small>
            </h3>
            <div className="le-layers" data-testid="le-layers">
              {[...sorted].reverse().map(layerRow)}
              {scene.elements.length === 0 && <p className="le-empty-layers">这个场景还是空的，从上面「添加元素」开始摆吧。</p>}
            </div>
          </section>
        </aside>

        {/* ---------------- 中间：画布 ---------------- */}
        <main className="le-stage-wrap">
          <div className="le-stage" ref={stageRef}>
            <div
              className={`le-frame le-frame--${sceneId}`}
              style={{ width: dispW, height: dispH }}
              data-testid="le-frame"
              data-scene={sceneId}
              data-ratio={safeCurScheme.ratio}
            >
              {sceneId === 'cover' ? (
                <div className="le-bg le-bg--cover" aria-hidden="true" />
              ) : (
                <div className="le-bg le-bg--table" aria-hidden="true">
                  <TableScene background={editorBackground} motion={false} />
                  {sceneId === 'ai' && <div className="le-bg-dim" />}
                </div>
              )}

              <div
                className="le-canvas"
                ref={canvasRef}
                data-testid="le-canvas"
                onPointerDown={onCanvasPointerDown}
              >
                {sorted.map((item) => {
                  if (!item.visible) return null;
                  const isSel = selected.includes(item.id);
                  const style: CSSProperties = {
                    left: `${item.x}%`,
                    top: `${item.y}%`,
                    width: `${item.w}%`,
                    height: `${item.h}%`,
                    transform: `translate(-50%, -50%) rotate(${item.rot}deg)`,
                    opacity: item.opacity,
                    zIndex: Math.min(40000, Math.max(0, Math.round(item.z * 10) + 1000)),
                  };
                  return (
                    <div
                      key={item.id}
                      className={`le-el le-el--${item.kind} ${isSel ? 'is-selected' : ''} ${item.locked ? 'is-locked' : ''}`}
                      style={style}
                      data-le-el={item.id}
                      data-testid={`le-el-${item.id}`}
                      title={item.locked ? `${item.label}（已锁定）` : item.label}
                      onPointerDown={(event) => startMove(event, item)}
                      onDoubleClick={(event) => {
                        event.stopPropagation();
                        if (item.kind === 'text' || item.kind === 'button' || item.kind === 'panel' || item.kind === 'guide') {
                          setSelected([item.id]);
                          setFocusTick((t) => t + 1);
                        }
                      }}
                    >
                      <div
                        className="le-el-visual"
                        style={{
                          transform: `scale(${item.flipX ? -1 : 1}, ${item.flipY ? -1 : 1})`,
                        }}
                      >
                        <ElementVisual item={item} scheme={safeCurScheme} />
                      </div>
                      {item.locked && (
                        <span className="le-lock-badge" aria-hidden="true">
                          <Icon name="lock" />
                        </span>
                      )}
                    </div>
                  );
                })}

                {/* 安全区 */}
                {showSafe && (
                  <div className="le-guides" aria-hidden="true">
                    <div
                      className="le-safe-box"
                      style={{
                        left: `${safeCurScheme.safeInset}%`,
                        top: `${safeCurScheme.safeInset}%`,
                        right: `${safeCurScheme.safeInset}%`,
                        bottom: `${safeCurScheme.safeInset}%`,
                      }}
                    />
                    <div className="le-center-line le-center-line--v" />
                    <div className="le-center-line le-center-line--h" />
                  </div>
                )}

                {/* 选框 */}
                <div className="le-overlays">
                  {visibleSel.length > 1 &&
                    visibleSel.map((item) => (
                      <div
                        key={item.id}
                        className="le-outline"
                        style={{
                          left: `${item.x}%`,
                          top: `${item.y}%`,
                          width: `${item.w}%`,
                          height: `${item.h}%`,
                          transform: `translate(-50%, -50%) rotate(${item.rot}deg)`,
                        }}
                      />
                    ))}

                  {selSingle && selSingle.visible && (
                    <div
                      className={`le-overlay ${selSingle.locked ? 'is-locked' : ''}`}
                      style={{
                        left: `${selSingle.x}%`,
                        top: `${selSingle.y}%`,
                        width: `${selSingle.w}%`,
                        height: `${selSingle.h}%`,
                        transform: `translate(-50%, -50%) rotate(${selSingle.rot}deg)`,
                      }}
                      data-testid="le-overlay"
                    >
                      {!selSingle.locked && (
                        <>
                          <span className="le-rotate-arm" />
                          <button
                            type="button"
                            className="le-rotate-knob"
                            title="拖动旋转（Shift 每 15° 吸附）"
                            data-testid="le-rotate"
                            tabIndex={-1}
                            onPointerDown={startRotate}
                          >
                            <Icon name="refresh" />
                          </button>
                          {CORNERS.map((corner) => (
                            <button
                              key={corner}
                              type="button"
                              className={`le-handle le-handle--${corner}`}
                              title="拖动缩放（Shift 等比）"
                              data-testid={`le-handle-${corner}`}
                              tabIndex={-1}
                              onPointerDown={(event) => startResize(event, corner)}
                            />
                          ))}
                        </>
                      )}
                      <span className="le-size-tag">
                        {selSingle.w.toFixed(1)}% × {selSingle.h.toFixed(1)}%
                        {selSingle.rot !== 0 ? ` · ${Math.round(selSingle.rot)}°` : ''}
                      </span>
                    </div>
                  )}

                  {multiBoxPct && (
                    <div
                      className="le-overlay le-overlay--group"
                      style={{
                        left: `${multiBoxPct.left}%`,
                        top: `${multiBoxPct.top}%`,
                        width: `${multiBoxPct.width}%`,
                        height: `${multiBoxPct.height}%`,
                      }}
                      data-testid="le-overlay-group"
                    >
                      <span className="le-rotate-arm" />
                      <button
                        type="button"
                        className="le-rotate-knob"
                        title="整组旋转（Shift 每 15° 吸附）"
                        data-testid="le-rotate"
                        tabIndex={-1}
                        onPointerDown={startRotate}
                      >
                        <Icon name="refresh" />
                      </button>
                      {CORNERS.map((corner) => (
                        <button
                          key={corner}
                          type="button"
                          className={`le-handle le-handle--${corner}`}
                          title="整组缩放（Shift 等比）"
                          data-testid={`le-handle-${corner}`}
                          tabIndex={-1}
                          onPointerDown={(event) => startResize(event, corner)}
                        />
                      ))}
                      <span className="le-size-tag le-size-tag--group">
                        已选 {visibleSel.length} 个 · {Math.round(multiBoxPct.width)}% × {Math.round(multiBoxPct.height)}%
                      </span>
                    </div>
                  )}

                  {marquee && (
                    <div
                      className="le-marquee"
                      style={{ left: marquee.left, top: marquee.top, width: marquee.width, height: marquee.height }}
                    />
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="le-statusbar">
            <span className="le-status-chip">
              {SCENE_LABEL[sceneId]} · 画框 {safeCurScheme.ratio}（{frame.w}×{frame.h} 设计坐标）
            </span>
            <div className="le-status-right">
              <label className="le-inline-field">
                <span>设计比例</span>
                <select
                  value={safeCurScheme.ratio}
                  data-testid="le-ratio"
                  onChange={(event) => patchScheme({ ratio: event.target.value as RatioKey })}
                >
                  <option value="16:9">16:9（横屏主流）</option>
                  <option value="16:10">16:10（平板/笔记本）</option>
                  <option value="4:3">4:3（旧屏）</option>
                </select>
              </label>
              <label className="le-inline-field">
                <span>安全区</span>
                <input
                  type="number"
                  min={0}
                  max={20}
                  step={1}
                  value={safeCurScheme.safeInset}
                  data-testid="le-safe-inset"
                  onChange={(event) => {
                    const v = Number(event.target.value);
                    if (Number.isFinite(v)) patchScheme({ safeInset: Math.min(20, Math.max(0, v)) }, 'safe-inset');
                  }}
                />
                <em>%</em>
              </label>
              <label className="le-check le-check--inline">
                <input type="checkbox" checked={showSafe} data-testid="le-toggle-safe" onChange={(event) => setShowSafe(event.target.checked)} />
                <span>显示安全区</span>
              </label>
              <button
                type="button"
                className={`le-btn le-btn--sm ${safeResult.issues.length > 0 ? 'le-btn--warn' : 'le-btn--gold'}`}
                data-testid="le-safe-btn"
                onClick={() => {
                  setShowSafe(true);
                  setReportOpen(true);
                }}
              >
                <Icon name="search" />
                比例安全区检查{safeResult.issues.length > 0 ? `（${safeResult.issues.length} 处）` : '（通过）'}
              </button>
            </div>
          </div>

          {reportOpen && (
            <div className={`le-report ${safeResult.issues.length > 0 ? 'has-issues' : ''}`} data-testid="le-safe-report" data-issues={safeResult.issues.length}>
              <div className="le-report-head">
                <strong>
                  「{SCENE_LABEL[sceneId]}」安全区检查：
                  {safeResult.issues.length === 0
                    ? `✅ ${safeResult.checked} 个可见元素都在 ${safeCurScheme.safeInset}% 安全区内`
                    : `⚠ ${safeResult.issues.length} 个元素贴边或超出安全区（共检查 ${safeResult.checked} 个可见元素）`}
                </strong>
                <button type="button" className="le-mini" title="关闭报告" onClick={() => setReportOpen(false)}>
                  <Icon name="close" />
                </button>
              </div>
              {safeResult.issues.length > 0 && (
                <ul>
                  {safeResult.issues.map((issue) => (
                    <li key={issue.id}>
                      <button type="button" className="le-link" onClick={() => setSelected([issue.id])}>
                        {issue.label}
                      </button>
                      <span>{issue.reason}</span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="le-tip">
                说明：按元素旋转后的外接矩形计算。正式画面在 16:9 / 16:10 / 4:3
                等多种屏幕上都会被完整显示；太贴边的字或按钮可能被圆角/刘海遮挡，建议留在安全区内。
              </p>
            </div>
          )}
        </main>

        {/* ---------------- 右侧：属性 ---------------- */}
        <aside className="le-right">
          <div className="le-right-head">
            <h3>属性</h3>
            <button type="button" className="le-btn le-btn--xs le-btn--ghost" onClick={resetCurrentScene} data-testid="le-reset-scene">
              恢复本场景默认
            </button>
          </div>
          {inspector}
        </aside>
      </div>

      {notice && (
        <div className={`le-notice le-notice--${notice.kind}`} role="status" data-testid="le-notice">
          <Icon name={notice.kind === 'err' ? 'info' : 'check'} />
          <span>{notice.text}</span>
        </div>
      )}
    </div>
  );
}
