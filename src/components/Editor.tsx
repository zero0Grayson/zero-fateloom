import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { SPREAD_BY_ID, type Spread } from '../data/spreads';
import { getAllSpreads, resolveSpread } from '../lib/customSpreads';
import type { SpreadGeometry } from '../lib/layout';
import { computeSpreadGeometry } from '../lib/layout';
import { readImageFile } from '../lib/images';
import { uid } from '../lib/ritual';
import { BUILTIN_BACKGROUNDS } from '../lib/storage';
import { useElementSize } from '../lib/useElementSize';
import type { DecorationInstance, LayoutScheme, LayoutStore } from '../types';
import { Icon } from './Art';
import { DECOR_BY_ID, DECOR_ITEMS, DecorArt } from './DecorArt';
import { Modal } from './Modal';
import { TableScene } from './TableScene';

interface EditorProps {
  store: LayoutStore;
  defaultSpreadId: string;
  motion: boolean;
  onSaveStore: (store: LayoutStore) => boolean;
  onClose: () => void;
  onToast: (text: string) => void;
}

interface GhostLayout {
  geo: SpreadGeometry;
  offsetX: number;
  offsetY: number;
}

const GHOST_TOP = 64;
const GHOST_TRAY = 84;
/** 点击托盘添加装饰时的默认落点：优先放在四角，避免一放上去就压住中央牌位。 */
const DEFAULT_SPOTS: Array<{ x: number; y: number }> = [
  { x: 16, y: 14 },
  { x: 82, y: 17 },
  { x: 13, y: 80 },
  { x: 85, y: 82 },
  { x: 28, y: 12 },
  { x: 72, y: 85 },
];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function baseDecoSize(viewportHeight: number): number {
  return Math.min(108, Math.max(58, viewportHeight * 0.095));
}

/** 与真实牌桌相同的牌阵计算器，只是在编辑器画布里预留顶栏、右栏与底栏的安全区域。 */
function computeGhostLayout(spread: Spread, width: number, height: number): GhostLayout {
  if (width <= 0 || height <= 0) return { geo: { cardW: 0, cardH: 0, slots: [] }, offsetX: 0, offsetY: 0 };
  const railW = clamp(width * 0.22, 176, 336);
  const safeW = Math.max(140, width - railW);
  const safeH = Math.max(110, height - GHOST_TOP - GHOST_TRAY);
  const geo = computeSpreadGeometry(spread, safeW, safeH, {
    padX: 16,
    padY: 28,
    maxCardW: 196,
    minCardW: 22,
  });
  return { geo, offsetX: 0, offsetY: GHOST_TOP };
}

/** 估算装饰物与每个牌位是否相压；按装饰可视范围（方形包围盒的 72%）估算，宁可多提醒。 */
function computeOverlaps(
  scheme: LayoutScheme,
  ghost: GhostLayout,
  width: number,
  height: number,
  baseSize: number,
): Set<number> {
  const blocked = new Set<number>();
  if (width <= 0 || height <= 0 || ghost.geo.cardW <= 0) return blocked;
  const decos = scheme.decorations.filter((item) => item.visible && item.opacity > 0.08);
  for (const deco of decos) {
    const size = baseSize * deco.scale;
    const rad = (deco.rotation * Math.PI) / 180;
    const half = (size / 2) * (Math.abs(Math.cos(rad)) + Math.abs(Math.sin(rad))) * 0.72;
    const dx = (deco.x / 100) * width;
    const dy = (deco.y / 100) * height;
    for (const slot of ghost.geo.slots) {
      const cx = ghost.offsetX + slot.cx;
      const cy = ghost.offsetY + slot.cy;
      const hw = slot.rotated ? ghost.geo.cardH / 2 : ghost.geo.cardW / 2;
      const hh = slot.rotated ? ghost.geo.cardW / 2 : ghost.geo.cardH / 2;
      if (Math.abs(cx - dx) < hw + half - 2 && Math.abs(cy - dy) < hh + half - 2) {
        blocked.add(slot.slot.index);
      }
    }
  }
  return blocked;
}

export function Editor({ store, defaultSpreadId, motion, onSaveStore, onClose, onToast }: EditorProps) {
  const [draft, setDraft] = useState<LayoutStore>(() => structuredClone(store));
  const [dirty, setDirty] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [ghostSpreadId, setGhostSpreadId] = useState(() =>
    resolveSpread(defaultSpreadId) ? defaultSpreadId : 'three',
  );
  const [showGhost, setShowGhost] = useState(true);
  const [trayOpen, setTrayOpen] = useState(true);
  const [trayTab, setTrayTab] = useState<'builtin' | 'custom' | 'background'>('builtin');
  const [dragGhost, setDragGhost] = useState<{ x: number; y: number; assetId: string } | null>(null);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const { ref: canvasSizeRef, size: canvasSize } = useElementSize<HTMLDivElement>();
  const setCanvasNode = useCallback(
    (node: HTMLDivElement | null) => {
      canvasRef.current = node;
      canvasSizeRef(node);
    },
    [canvasSizeRef],
  );
  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const customInputRef = useRef<HTMLInputElement | null>(null);
  const suppressClickRef = useRef(false);

  const active = draft.schemes.find((scheme) => scheme.id === draft.activeSchemeId) ?? draft.schemes[0];
  const selected = active.decorations.find((item) => item.instanceId === selectedId) ?? null;
  const ghostSpread = resolveSpread(ghostSpreadId) ?? SPREAD_BY_ID.three;
  const ghostChoices = getAllSpreads();
  const baseSize = baseDecoSize(window.innerHeight);
  const ghost = useMemo(
    () => computeGhostLayout(ghostSpread, canvasSize.width, canvasSize.height),
    [ghostSpread, canvasSize.width, canvasSize.height],
  );
  const blocked = useMemo(
    () => computeOverlaps(active, ghost, canvasSize.width, canvasSize.height, baseSize),
    [active, ghost, canvasSize.width, canvasSize.height, baseSize],
  );

  const mutateActive = useCallback((updater: (scheme: LayoutScheme) => LayoutScheme) => {
    setDraft((prev) => ({
      ...prev,
      schemes: prev.schemes.map((scheme) =>
        scheme.id === prev.activeSchemeId ? { ...updater(scheme), updatedAt: Date.now() } : scheme,
      ),
    }));
    setDirty(true);
  }, []);

  const updateInstance = useCallback(
    (instanceId: string, patch: Partial<DecorationInstance>) => {
      mutateActive((scheme) => ({
        ...scheme,
        decorations: scheme.decorations.map((item) =>
          item.instanceId === instanceId ? { ...item, ...patch } : item,
        ),
      }));
    },
    [mutateActive],
  );

  const addInstanceAt = useCallback(
    (assetId: string, x: number, y: number) => {
      const instanceId = uid('deco');
      mutateActive((scheme) => ({
        ...scheme,
        decorations: [
          ...scheme.decorations,
          {
            instanceId,
            assetId,
            x: Number(clamp(x, 3, 97).toFixed(2)),
            y: Number(clamp(y, 6, 94).toFixed(2)),
            scale: 1,
            rotation: assetId === 'deco_feather' ? -18 : 0,
            opacity: 1,
            visible: true,
            zIndex: Math.max(0, ...scheme.decorations.map((item) => item.zIndex)) + 1,
          },
        ],
      }));
      setSelectedId(instanceId);
    },
    [mutateActive],
  );

  const removeInstance = (instanceId: string) => {
    mutateActive((scheme) => ({
      ...scheme,
      decorations: scheme.decorations.filter((item) => item.instanceId !== instanceId),
    }));
    setSelectedId(null);
  };

  const moveLayer = (instanceId: string, direction: 1 | -1) => {
    mutateActive((scheme) => {
      const sorted = [...scheme.decorations].sort((a, b) => a.zIndex - b.zIndex);
      const index = sorted.findIndex((item) => item.instanceId === instanceId);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= sorted.length) return scheme;
      [sorted[index], sorted[target]] = [sorted[target], sorted[index]];
      return {
        ...scheme,
        decorations: sorted.map((item, i) => ({ ...item, zIndex: i + 1 })),
      };
    });
  };

  const beginMoveInstance = (event: ReactPointerEvent<HTMLDivElement>, instanceId: string) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    setSelectedId(instanceId);
    const instance = active.decorations.find((item) => item.instanceId === instanceId);
    const canvas = canvasRef.current;
    if (!instance || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const startX = event.clientX;
    const startY = event.clientY;
    const originX = instance.x;
    const originY = instance.y;
    let moved = false;

    const onMove = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 3) return;
      moved = true;
      const nx = clamp(originX + ((ev.clientX - startX) / rect.width) * 100, 2, 98);
      const ny = clamp(originY + ((ev.clientY - startY) / rect.height) * 100, 4, 96);
      updateInstance(instanceId, { x: Number(nx.toFixed(2)), y: Number(ny.toFixed(2)) });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const beginTrayPointer = (event: ReactPointerEvent<HTMLButtonElement>, assetId: string) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const startX = event.clientX;
    const startY = event.clientY;
    let moved = false;
    const onMove = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 6) return;
      moved = true;
      setDragGhost({ x: ev.clientX, y: ev.clientY, assetId });
    };
    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      setDragGhost(null);
      if (!moved) return; // 没有拖动时交给 click 事件处理
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 80);
      const rect = canvasRef.current?.getBoundingClientRect();
      if (
        rect &&
        ev.clientX >= rect.left &&
        ev.clientX <= rect.right &&
        ev.clientY >= rect.top &&
        ev.clientY <= rect.bottom
      ) {
        const x = ((ev.clientX - rect.left) / rect.width) * 100;
        const y = ((ev.clientY - rect.top) / rect.height) * 100;
        addInstanceAt(assetId, x, y);
      }
    };
    const onCancel = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      setDragGhost(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  };

  const addFromTrayClick = (assetId: string) => {
    if (suppressClickRef.current) return;
    const spot = DEFAULT_SPOTS[active.decorations.length % DEFAULT_SPOTS.length];
    addInstanceAt(assetId, spot.x, spot.y);
  };

  const onCustomFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const result = await readImageFile(file, { maxBytes: 2.5 * 1024 * 1024, maxDimension: 1024 });
    if (!result.ok) {
      onToast(result.error);
      return;
    }
    const assetId = uid('custom');
    const name = file.name.replace(/\.[^.]+$/, '').slice(0, 16) || '自定义装饰';
    setDraft((prev) => ({
      ...prev,
      customAssets: [...prev.customAssets, { id: assetId, name, src: result.src, createdAt: Date.now() }],
    }));
    setTrayTab('custom');
    const spot = DEFAULT_SPOTS[(active.decorations.length + 1) % DEFAULT_SPOTS.length];
    addInstanceAt(assetId, spot.x, spot.y);
    onToast(result.animated ? '动图装饰已加入桌面，播放时保留动画帧。' : '自定义装饰已加入桌面。');
  };

  const removeCustomAsset = (assetId: string) => {
    let used = 0;
    draft.schemes.forEach((scheme) => {
      used += scheme.decorations.filter((item) => item.assetId === assetId).length;
    });
    if (
      used > 0 &&
      !window.confirm(`这个素材仍被 ${used} 个桌面装饰实例使用，删除后会同时移除它们。确定删除素材吗？`)
    ) {
      return;
    }
    setDraft((prev) => ({
      ...prev,
      customAssets: prev.customAssets.filter((item) => item.id !== assetId),
      schemes: prev.schemes.map((scheme) => ({
        ...scheme,
        decorations: scheme.decorations.filter((item) => item.assetId !== assetId),
      })),
    }));
    if (selected?.assetId === assetId) setSelectedId(null);
    setDirty(true);
    onToast('自定义素材已删除。');
  };

  const onBackgroundFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const result = await readImageFile(file, { maxBytes: 4.5 * 1024 * 1024, maxDimension: 2560 });
    if (!result.ok) {
      onToast(result.error);
      return;
    }
    mutateActive((scheme) => ({
      ...scheme,
      background: { kind: 'custom', id: uid('bg'), src: result.src, name: file.name },
    }));
    onToast(result.animated ? '自定义桌布已导入，GIF 动画帧会保留。' : '自定义桌布已导入。');
  };

  const switchScheme = (schemeId: string) => {
    setDraft((prev) => ({ ...prev, activeSchemeId: schemeId }));
    setSelectedId(null);
    setDirty(true);
  };

  const duplicateScheme = () => {
    const now = Date.now();
    const source = active;
    const id = uid('scheme');
    const copy: LayoutScheme = {
      ...structuredClone(source),
      id,
      name: `${source.name} · 副本`.slice(0, 22),
      decorations: source.decorations.map((item) => ({ ...item, instanceId: uid('deco') })),
      createdAt: now,
      updatedAt: now,
    };
    setDraft((prev) => ({ ...prev, schemes: [...prev.schemes, copy], activeSchemeId: id }));
    setSelectedId(null);
    setDirty(true);
    onToast('已复制当前方案，可以继续调整。');
  };

  const newScheme = () => {
    const now = Date.now();
    const id = uid('scheme');
    const scheme: LayoutScheme = {
      id,
      name: `新方案 ${draft.schemes.length + 1}`,
      background: { kind: 'builtin', id: 'night-table' },
      decorations: [],
      createdAt: now,
      updatedAt: now,
    };
    setDraft((prev) => ({ ...prev, schemes: [...prev.schemes, scheme], activeSchemeId: id }));
    setSelectedId(null);
    setDirty(true);
    onToast('已新建空白方案，桌布和装饰都可以重新选。');
  };

  const removeScheme = () => {
    if (draft.schemes.length <= 1) {
      onToast('至少需要保留一套桌面方案。');
      return;
    }
    if (!window.confirm(`确定删除方案「${active.name}」吗？`)) return;
    const remaining = draft.schemes.filter((scheme) => scheme.id !== active.id);
    setDraft((prev) => ({ ...prev, schemes: remaining, activeSchemeId: remaining[0].id }));
    setSelectedId(null);
    setDirty(true);
  };

  const saveDraft = (closeAfter: boolean) => {
    if (blocked.size > 0) {
      const names = ghost.geo.slots
        .filter((slot) => blocked.has(slot.slot.index))
        .map((slot) => slot.slot.name)
        .join('、');
      if (
        !window.confirm(
          `有 ${blocked.size} 个牌位可能被装饰遮挡（${names}）。\n你仍然可以保存，正式占卜时卡牌会显示在装饰上方。要保存吗？`,
        )
      ) {
        return;
      }
    }
    const toSave: LayoutStore = structuredClone(draft);
    toSave.schemes = toSave.schemes.map((scheme) => ({ ...scheme, updatedAt: Date.now() }));
    const ok = onSaveStore(toSave);
    if (!ok) {
      onToast('保存失败：本地存储空间不足。请缩小或减少自定义图片后再试。');
      return;
    }
    setDraft(toSave);
    setDirty(false);
    onToast(closeAfter ? '桌面方案已保存，正在回到牌桌。' : '桌面方案已保存。');
    if (closeAfter) onClose();
  };

  const handleClose = () => {
    if (dirty && !window.confirm('桌面有尚未保存的修改，确定不保存就返回牌桌吗？')) return;
    onClose();
  };

  const blockedNames = ghost.geo.slots
    .filter((slot) => blocked.has(slot.slot.index))
    .map((slot) => `${slot.slot.index + 1}·${slot.slot.name}`);

  const previewAsset = dragGhost
    ? draft.customAssets.find((asset) => asset.id === dragGhost.assetId)
    : null;

  const editorStyle = {
    '--deco-size': `${baseSize}px`,
  } as CSSProperties;

  return (
    <div className={`editor-screen ${trayOpen ? '' : 'is-tray-closed'}`} style={editorStyle} data-testid="editor-screen">
      <header className="editor-top">
        <div className="editor-title">
          <button type="button" className="icon-btn" onClick={handleClose} aria-label="返回牌桌" data-testid="editor-close">
            <Icon name="chevronLeft" />
          </button>
          <div>
            <p className="eyebrow">TABLE ATELIER</p>
            <h2>桌面布置</h2>
          </div>
        </div>

        <label className="editor-scheme-select">
          <span>当前方案</span>
          <select
            value={active.id}
            onChange={(event) => switchScheme(event.target.value)}
            data-testid="editor-scheme-select"
            aria-label="切换桌面方案"
          >
            {draft.schemes.map((scheme) => (
              <option key={scheme.id} value={scheme.id}>
                {scheme.name}
              </option>
            ))}
          </select>
        </label>

        <div className="editor-top-actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => bgInputRef.current?.click()}>
            <Icon name="image" />
            <span>导入桌布</span>
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => saveDraft(false)} data-testid="editor-save">
            <Icon name="check" />
            保存
          </button>
          <button type="button" className="btn btn-gold btn-sm" onClick={() => saveDraft(true)} data-testid="editor-save-exit">
            保存并退出
            <Icon name="chevronRight" />
          </button>
        </div>
      </header>

      <div className="editor-workspace">
        <div
          className="editor-canvas"
          ref={setCanvasNode}
          onPointerDown={(event) => {
            if (event.target === event.currentTarget) setSelectedId(null);
          }}
          data-testid="editor-canvas"
        >
          <div className="editor-scene" aria-hidden="true">
            <TableScene background={active.background} motion={motion} />
          </div>

          {showGhost && ghost.geo.cardW > 0 && (
            <div className="editor-ghost-layer" aria-hidden="true">
              {ghost.geo.slots.map(({ slot, cx, cy, rotated }) => (
                <div
                  key={slot.id}
                  className={`editor-ghost-slot ${blocked.has(slot.index) ? 'is-blocked' : ''} ${
                    rotated ? 'is-rotated' : ''
                  }`}
                  style={{
                    left: ghost.offsetX + cx,
                    top: ghost.offsetY + cy,
                    width: ghost.geo.cardW,
                    height: ghost.geo.cardH,
                    transform: `translate(-50%, -50%)${rotated ? ' rotate(90deg)' : ''}`,
                  }}
                >
                  <span className="editor-ghost-num">{String(slot.index + 1).padStart(2, '0')}</span>
                  <span className="editor-ghost-name">{slot.name}</span>
                </div>
              ))}
            </div>
          )}

          <div className="editor-deco-layer">
            {[...active.decorations]
              .sort((a, b) => a.zIndex - b.zIndex)
              .map((instance) => {
                const custom = draft.customAssets.find((asset) => asset.id === instance.assetId);
                const isSelected = instance.instanceId === selectedId;
                return (
                  <div
                    key={instance.instanceId}
                    className={`editor-deco ${isSelected ? 'is-selected' : ''} ${
                      instance.visible ? '' : 'is-hidden'
                    }`}
                    style={{
                      left: `${instance.x}%`,
                      top: `${instance.y}%`,
                      width: `calc(var(--deco-size) * ${instance.scale})`,
                      height: `calc(var(--deco-size) * ${instance.scale})`,
                      opacity: instance.visible ? instance.opacity : 0.24,
                      transform: `translate(-50%, -50%) rotate(${instance.rotation}deg)`,
                      zIndex: instance.zIndex,
                    }}
                    onPointerDown={(event) => beginMoveInstance(event, instance.instanceId)}
                    data-testid={`editor-deco-${instance.instanceId}`}
                    data-asset-id={instance.assetId}
                  >
                    {custom ? (
                      <img className="editor-deco-img" src={custom.src} alt={custom.name} draggable={false} />
                    ) : (
                      <DecorArt assetId={instance.assetId} className="editor-deco-art" />
                    )}
                    {isSelected && (
                      <>
                        <span className="deco-corner deco-corner--tl" />
                        <span className="deco-corner deco-corner--tr" />
                        <span className="deco-corner deco-corner--bl" />
                        <span className="deco-corner deco-corner--br" />
                        <span className="deco-rotate-mark" aria-hidden="true">
                          ↻
                        </span>
                      </>
                    )}
                  </div>
                );
              })}
          </div>

        </div>

        <aside className="editor-inspector" aria-label="桌面布置属性">
          <section className="inspector-section">
            <h3>当前方案</h3>
            <label className="field-label field-label--simple" htmlFor="scheme-name-input">
              方案名称
            </label>
            <input
              id="scheme-name-input"
              className="text-input"
              value={active.name}
              maxLength={22}
              onChange={(event) =>
                mutateActive((scheme) => ({ ...scheme, name: event.target.value.slice(0, 22) }))
              }
              data-testid="editor-scheme-name"
            />
            <div className="inspector-btn-row">
              <button type="button" className="btn btn-outline btn-xs" onClick={duplicateScheme}>
                <Icon name="copy" />
                复制方案
              </button>
              <button type="button" className="btn btn-outline btn-xs" onClick={newScheme}>
                <Icon name="plus" />
                新建方案
              </button>
              <button
                type="button"
                className="btn btn-danger-ghost btn-xs"
                onClick={removeScheme}
                disabled={draft.schemes.length <= 1}
              >
                <Icon name="trash" />
                删除
              </button>
            </div>
          </section>

          <section className="inspector-section">
            <div className="inspector-head-row">
              <h3>牌位虚影</h3>
              <button
                type="button"
                role="switch"
                aria-checked={showGhost}
                className={`switch switch--small ${showGhost ? 'is-on' : ''}`}
                onClick={() => setShowGhost((value) => !value)}
                data-testid="editor-ghost-toggle"
              >
                <span />
                <em>{showGhost ? '显示中' : '已隐藏'}</em>
              </button>
            </div>
            <label className="field-label field-label--simple" htmlFor="ghost-spread-select">
              预览牌阵
            </label>
            <select
              id="ghost-spread-select"
              className="select-input"
              value={ghostSpreadId}
              onChange={(event) => setGhostSpreadId(event.target.value)}
            >
              {ghostChoices.map((spread) => (
                <option key={spread.id} value={spread.id}>
                  {spread.name}（{spread.count} 张）
                </option>
              ))}
            </select>
            <div
              className={`overlap-note ${blocked.size > 0 ? 'has-warning' : 'is-safe'}`}
              data-testid="overlap-note"
              role="status"
            >
              <Icon name={blocked.size > 0 ? 'info' : 'check'} />
              <span>
                {blocked.size > 0
                  ? `可能遮挡 ${blocked.size} 个牌位：${blockedNames.join('、')}。可以继续摆放，保存时会再次提醒。`
                  : `安全：${ghostSpread.name} 的牌位没有被装饰遮挡。`}
              </span>
            </div>
          </section>

          <section className="inspector-section inspector-section--selected">
            <h3>选中的装饰</h3>
            {selected ? (
              <>
                <div className="selected-deco-head">
                  <strong>
                    {DECOR_BY_ID[selected.assetId]?.name ??
                      draft.customAssets.find((asset) => asset.id === selected.assetId)?.name ??
                      '自定义装饰'}
                  </strong>
                  <span>{selected.visible ? '显示中' : '已在牌桌隐藏'}</span>
                </div>
                <label className="slider-row">
                  <span>大小</span>
                  <input
                    type="range"
                    min="0.3"
                    max="2.4"
                    step="0.05"
                    value={selected.scale}
                    onChange={(event) => updateInstance(selected.instanceId, { scale: Number(event.target.value) })}
                    data-testid="deco-scale"
                  />
                  <output>{Math.round(selected.scale * 100)}%</output>
                </label>
                <label className="slider-row">
                  <span>旋转</span>
                  <input
                    type="range"
                    min="-180"
                    max="180"
                    step="1"
                    value={selected.rotation}
                    onChange={(event) => updateInstance(selected.instanceId, { rotation: Number(event.target.value) })}
                    data-testid="deco-rotate"
                  />
                  <output>{selected.rotation}°</output>
                </label>
                <label className="slider-row">
                  <span>不透明</span>
                  <input
                    type="range"
                    min="0.1"
                    max="1"
                    step="0.02"
                    value={selected.opacity}
                    onChange={(event) => updateInstance(selected.instanceId, { opacity: Number(event.target.value) })}
                    data-testid="deco-opacity"
                  />
                  <output>{Math.round(selected.opacity * 100)}%</output>
                </label>
                <div className="inspector-btn-row inspector-btn-row--four">
                  <button
                    type="button"
                    className="btn btn-outline btn-xs"
                    onClick={() => updateInstance(selected.instanceId, { visible: !selected.visible })}
                    data-testid="deco-visible"
                  >
                    <Icon name={selected.visible ? 'eye' : 'eyeOff'} />
                    {selected.visible ? '隐藏' : '显示'}
                  </button>
                  <button type="button" className="btn btn-outline btn-xs" onClick={() => moveLayer(selected.instanceId, 1)}>
                    <Icon name="layerUp" />
                    上移一层
                  </button>
                  <button type="button" className="btn btn-outline btn-xs" onClick={() => moveLayer(selected.instanceId, -1)}>
                    <Icon name="layerDown" />
                    下移一层
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger-ghost btn-xs"
                    onClick={() => removeInstance(selected.instanceId)}
                    data-testid="deco-delete"
                  >
                    <Icon name="trash" />
                    删除实例
                  </button>
                </div>
              </>
            ) : (
              <p className="inspector-note">还没有选中装饰。</p>
            )}
          </section>
        </aside>
      </div>

      <section className={`editor-tray ${trayOpen ? 'is-open' : 'is-collapsed'}`} aria-label="素材抽屉">
        <div className="editor-tray-head">
          <div className="editor-tray-tabs" role="tablist" aria-label="素材分类">
            <button
              type="button"
              role="tab"
              aria-selected={trayTab === 'builtin'}
              className={`tray-tab ${trayTab === 'builtin' ? 'is-active' : ''}`}
              onClick={() => {
                setTrayTab('builtin');
                setTrayOpen(true);
              }}
            >
              内置装饰 <small>{DECOR_ITEMS.length}</small>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={trayTab === 'custom'}
              className={`tray-tab ${trayTab === 'custom' ? 'is-active' : ''}`}
              onClick={() => {
                setTrayTab('custom');
                setTrayOpen(true);
              }}
            >
              我的装饰 <small>{draft.customAssets.length}</small>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={trayTab === 'background'}
              className={`tray-tab ${trayTab === 'background' ? 'is-active' : ''}`}
              onClick={() => {
                setTrayTab('background');
                setTrayOpen(true);
              }}
            >
              桌布 <small>{BUILTIN_BACKGROUNDS.length}</small>
            </button>
          </div>
          <button type="button" className="btn btn-ghost btn-xs" onClick={() => setTrayOpen((value) => !value)} data-testid="editor-tray-toggle">
            <Icon name={trayOpen ? 'arrowDown' : 'arrowUp'} />
            {trayOpen ? '收起素材' : '拉出素材'}
          </button>
        </div>

        {trayOpen && (
          <div className="editor-tray-body" data-testid="editor-tray-body">
            {trayTab === 'builtin' && (
              <div className="tray-items">
                {DECOR_ITEMS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="tray-item"
                    onClick={() => addFromTrayClick(item.id)}
                    onPointerDown={(event) => beginTrayPointer(event, item.id)}
                    data-testid={`tray-item-${item.id}`}
                  >
                    <span className="tray-item-thumb">
                      <DecorArt assetId={item.id} className="tray-item-svg" />
                    </span>
                    <span className="tray-item-name">{item.name}</span>
                    <small>{item.hint}</small>
                  </button>
                ))}
              </div>
            )}

            {trayTab === 'custom' && (
              <div className="tray-items">
                <button type="button" className="tray-item tray-item--add" onClick={() => customInputRef.current?.click()}>
                  <span className="tray-item-thumb tray-item-thumb--add">
                    <Icon name="plus" />
                  </span>
                  <span className="tray-item-name">自定义</span>
                  <small>PNG / WebP / GIF</small>
                </button>
                {draft.customAssets.map((asset) => (
                  <div key={asset.id} className="tray-custom-wrap">
                    <button
                      type="button"
                      className="tray-item"
                      onClick={() => addFromTrayClick(asset.id)}
                      onPointerDown={(event) => beginTrayPointer(event, asset.id)}
                      data-testid={`tray-custom-${asset.id}`}
                    >
                      <span className="tray-item-thumb">
                        <img src={asset.src} alt="" draggable={false} />
                      </span>
                      <span className="tray-item-name">{asset.name}</span>
                      <small>我的素材</small>
                    </button>
                    <button
                      type="button"
                      className="tray-item-del"
                      onClick={() => removeCustomAsset(asset.id)}
                      aria-label={`删除自定义素材${asset.name}`}
                      title="删除素材"
                    >
                      <Icon name="close" />
                    </button>
                  </div>
                ))}
                {draft.customAssets.length === 0 && (
                  <p className="tray-empty-note">还没有自己的装饰素材。点“自定义”上传透明底 PNG、WebP 或 GIF 动图（单张不超过 2.5 MB）。</p>
                )}
              </div>
            )}

            {trayTab === 'background' && (
              <div className="tray-bgs">
                {BUILTIN_BACKGROUNDS.map((bg) => {
                  const activeBg = active.background.kind === 'builtin' && active.background.id === bg.id;
                  return (
                    <button
                      key={bg.id}
                      type="button"
                      className={`bg-option ${activeBg ? 'is-active' : ''}`}
                      onClick={() => mutateActive((scheme) => ({ ...scheme, background: { kind: 'builtin', id: bg.id } }))}
                      data-testid={`bg-option-${bg.id}`}
                    >
                      <span className={`bg-swatch bg-swatch--${bg.id}`} />
                      <span className="bg-option-text">
                        <strong>{bg.name}</strong>
                        <small>{bg.mood}</small>
                      </span>
                      {activeBg && <Icon name="check" />}
                    </button>
                  );
                })}
                {active.background.kind === 'custom' && (
                  <button type="button" className="bg-option bg-option--custom is-active" onClick={() => bgInputRef.current?.click()}>
                    <span className="bg-swatch bg-swatch--custom">
                      {active.background.src && <img src={active.background.src} alt="" />}
                    </span>
                    <span className="bg-option-text">
                      <strong>自定义桌布</strong>
                      <small>{active.background.name ?? '点击可更换图片'}</small>
                    </span>
                    <Icon name="check" />
                  </button>
                )}
                <button type="button" className="bg-option bg-option--import" onClick={() => bgInputRef.current?.click()}>
                  <span className="bg-swatch bg-swatch--import">
                    <Icon name="image" />
                  </span>
                  <span className="bg-option-text">
                    <strong>导入桌布…</strong>
                    <small>PNG / JPEG / WebP / GIF</small>
                  </span>
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      <input
        ref={bgInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="sr-only"
        onChange={onBackgroundFile}
        data-testid="bg-file-input"
      />
      <input
        ref={customInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="sr-only"
        onChange={onCustomFile}
        data-testid="custom-file-input"
      />

      {dragGhost && (
        <div
          className="editor-drag-ghost"
          style={{ left: dragGhost.x, top: dragGhost.y, width: baseSize * 1.08, height: baseSize * 1.08 }}
          aria-hidden="true"
        >
          {previewAsset ? (
            <img src={previewAsset.src} alt="" />
          ) : (
            <DecorArt assetId={dragGhost.assetId} className="editor-drag-ghost-art" />
          )}
        </div>
      )}
    </div>
  );
}
