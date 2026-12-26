import { useEffect, useMemo, useRef, useState } from 'react';
import { CARD_ASPECT, type Spread, type SpreadSlot } from '../data/spreads';
import {
  MAX_CUSTOM_SPREAD_NAME,
  MAX_CUSTOM_SPREAD_SLOTS,
  makeCustomSpreadDraft,
  makeCustomSpreadSlot,
  normalizeCustomSpread,
  saveCustomSpreads,
  type CustomSpread,
} from '../lib/customSpreads';
import { Icon } from './Art';
import { Modal } from './Modal';

interface CustomSpreadEditorProps {
  initialSpreads: CustomSpread[];
  initialEditId?: string | null;
  onCancel: () => void;
  onSelect: (spread: Spread) => void;
  onListChange: (list: CustomSpread[]) => void;
}

const VIRTUAL_W = 1600;
const VIRTUAL_H = 900;
const CARD_W = 118;
const CARD_H = CARD_W * CARD_ASPECT;

function clampX(value: number): number {
  return Math.min((VIRTUAL_W / 2 - CARD_W / 2) / CARD_W, Math.max(-(VIRTUAL_W / 2 - CARD_W / 2) / CARD_W, value));
}
function clampY(value: number): number {
  return Math.min((VIRTUAL_H / 2 - CARD_H / 2) / CARD_H, Math.max(-(VIRTUAL_H / 2 - CARD_H / 2) / CARD_H, value));
}
function round2(value: number): number {
  return Number(value.toFixed(2));
}

function cloneDraft(spread: CustomSpread): CustomSpread {
  return {
    ...spread,
    slots: spread.slots.map((slot) => ({ ...slot })),
  };
}

function nextSlotPosition(count: number): { x: number; y: number } {
  const cols = 4;
  const col = count % cols;
  const row = Math.floor(count / cols);
  const rowCount = Math.min(cols, count - row * cols + 1);
  return {
    x: round2(clampX((col - (rowCount - 1) / 2) * 1.3)),
    y: round2(clampY(row === 0 ? 0 : row === 1 ? 1.08 : -1.08)),
  };
}

export function CustomSpreadEditor({
  initialSpreads,
  initialEditId,
  onCancel,
  onSelect,
  onListChange,
}: CustomSpreadEditorProps) {
  const [list, setList] = useState<CustomSpread[]>(initialSpreads);
  const [draft, setDraft] = useState<CustomSpread>(() => {
    const found = initialEditId ? initialSpreads.find((spread) => spread.id === initialEditId) : null;
    return found ? cloneDraft(found) : makeCustomSpreadDraft();
  });
  const [selectedSlot, setSelectedSlot] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    index: number;
    startClientX: number;
    startClientY: number;
    startX: number;
    startY: number;
    rect: DOMRect;
  } | null>(null);

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const dx = ((event.clientX - drag.startClientX) / drag.rect.width) * (VIRTUAL_W / CARD_W);
      const dy = ((event.clientY - drag.startClientY) / drag.rect.height) * (VIRTUAL_H / CARD_H);
      const nextX = round2(clampX(drag.startX + dx));
      const nextY = round2(clampY(drag.startY + dy));
      setDraft((prev) => ({
        ...prev,
        slots: prev.slots.map((slot, index) => (index === drag.index ? { ...slot, x: nextX, y: nextY } : slot)),
      }));
    };
    const onUp = () => {
      dragRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  const stageSlots = useMemo(
    () =>
      draft.slots.map((slot, index) => ({
        slot,
        index,
        left: ((VIRTUAL_W / 2 + slot.x * CARD_W) / VIRTUAL_W) * 100,
        top: ((VIRTUAL_H / 2 + slot.y * CARD_H) / VIRTUAL_H) * 100,
        width: (CARD_W / VIRTUAL_W) * 100,
        height: (CARD_H / VIRTUAL_H) * 100,
      })),
    [draft.slots],
  );

  const updateDraft = (patch: Partial<CustomSpread>) => {
    setError(null);
    setNotice(null);
    setDraft((prev) => ({ ...prev, ...patch }));
  };

  const updateSlot = (index: number, patch: Partial<SpreadSlot>) => {
    setError(null);
    setNotice(null);
    setDraft((prev) => ({
      ...prev,
      slots: prev.slots.map((slot, i) => (i === index ? { ...slot, ...patch } : slot)),
    }));
  };

  const addSlot = () => {
    if (draft.slots.length >= MAX_CUSTOM_SPREAD_SLOTS) {
      setError(`最多可以添加 ${MAX_CUSTOM_SPREAD_SLOTS} 个牌位。`);
      return;
    }
    const pos = nextSlotPosition(draft.slots.length);
    const index = draft.slots.length;
    const slot = makeCustomSpreadSlot(index, pos.x, pos.y, `牌位 ${index + 1}`);
    setDraft((prev) => ({ ...prev, slots: [...prev.slots, slot] }));
    setSelectedSlot(index);
  };

  const removeSlot = (index: number) => {
    if (draft.slots.length <= 1) {
      setError('至少保留 1 个牌位；可以直接修改这个牌位的名称和注释。');
      return;
    }
    setDraft((prev) => ({
      ...prev,
      slots: prev.slots.filter((_, i) => i !== index).map((slot, i) => ({ ...slot, id: `slot-${i}`, index: i })),
    }));
    setSelectedSlot((prev) => Math.max(0, Math.min(prev, draft.slots.length - 2)));
  };

  const startDrag = (event: React.PointerEvent<HTMLDivElement>, index: number) => {
    if (event.button !== 0) return;
    const rect = stageRef.current?.getBoundingClientRect();
    const slot = draft.slots[index];
    if (!rect || !slot) return;
    event.preventDefault();
    setSelectedSlot(index);
    dragRef.current = {
      index,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startX: slot.x,
      startY: slot.y,
      rect,
    };
  };

  const startNew = () => {
    setDraft(makeCustomSpreadDraft());
    setSelectedSlot(0);
    setError(null);
    setNotice('已新建空白牌阵草稿，编辑好后点「保存并选用」。');
  };

  const editSaved = (spread: CustomSpread) => {
    setDraft(cloneDraft(spread));
    setSelectedSlot(0);
    setError(null);
    setNotice(null);
  };

  const deleteSaved = (spread: CustomSpread) => {
    if (!window.confirm(`确定删除自定义牌阵「${spread.name}」吗？已经保存过的其他牌阵不受影响。`)) return;
    const next = list.filter((item) => item.id !== spread.id);
    if (!saveCustomSpreads(next)) {
      setError('浏览器本地存储空间不足，删除没有保存成功。');
      return;
    }
    setList(next);
    onListChange(next);
    if (draft.id === spread.id) {
      setDraft(makeCustomSpreadDraft());
      setSelectedSlot(0);
    }
    setNotice(`已删除「${spread.name}」。`);
  };

  const save = () => {
    setError(null);
    setNotice(null);
    if (!draft.name.trim()) {
      setError('请先给牌阵起一个名字。');
      return;
    }
    if (draft.slots.length === 0) {
      setError('至少需要 1 个牌位。');
      return;
    }
    const normalized = normalizeCustomSpread({
      ...draft,
      updatedAt: Date.now(),
    });
    if (!normalized) {
      setError('牌阵内容不完整，请检查名称与牌位。');
      return;
    }
    const next = [normalized, ...list.filter((item) => item.id !== normalized.id)];
    if (!saveCustomSpreads(next)) {
      setError('浏览器本地存储空间不足，牌阵没有保存成功；可以删掉一些不用的自定义牌阵再试。');
      return;
    }
    setList(next);
    onListChange(next);
    onSelect(normalized);
  };

  return (
    <Modal className="spread-editor-modal" labelledBy="spread-editor-title" testId="spread-editor-modal" onClose={onCancel}>
      <div className="se-head">
        <div>
          <p className="eyebrow">CUSTOM SPREAD · 自定义牌阵</p>
          <h2 id="spread-editor-title">排一副只属于你的牌阵</h2>
        </div>
        <button type="button" className="icon-btn" onClick={onCancel} aria-label="关闭自定义牌阵编辑">
          <Icon name="close" />
        </button>
      </div>

      <div className="se-body">
        <aside className="se-list" aria-label="已保存的自定义牌阵">
          <div className="se-list-head">
            <strong>我的牌阵</strong>
            <span>{list.length} 套</span>
            <button type="button" className="btn btn-outline btn-xs" onClick={startNew} data-testid="spread-editor-new">
              + 新建牌阵
            </button>
          </div>
          {list.length === 0 ? (
            <p className="se-empty">还没有保存过自定义牌阵。直接在右边编辑草稿，保存后就会出现在这里，可以保存很多套、随时改名或删除。</p>
          ) : (
            <div className="se-saved-list">
              {list.map((spread) => (
                <div
                  key={spread.id}
                  className={`se-saved-row ${draft.id === spread.id ? 'is-active' : ''}`}
                  data-testid={`spread-editor-saved-${spread.id}`}
                >
                  <button type="button" className="se-saved-main" onClick={() => editSaved(spread)}>
                    <strong>{spread.name}</strong>
                    <small>
                      {spread.count} 张 · {spread.slots.map((slot) => slot.name).slice(0, 3).join(' / ')}
                    </small>
                  </button>
                  <div className="se-saved-actions">
                    <button type="button" className="se-mini-btn" onClick={() => onSelect(spread)} data-testid={`spread-editor-use-${spread.id}`}>
                      使用
                    </button>
                    <button type="button" className="se-mini-btn se-mini-btn--danger" onClick={() => deleteSaved(spread)} data-testid={`spread-editor-delete-${spread.id}`}>
                      删除
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <p className="se-list-tip">「使用」会直接选中这套牌阵并回到问卜窗口；「编辑」会把它载入右侧继续修改。</p>
        </aside>

        <section className="se-editor" aria-label="编辑牌阵">
          <div className="se-meta">
            <label className="se-field">
              <span>牌阵名称</span>
              <input
                type="text"
                value={draft.name}
                maxLength={MAX_CUSTOM_SPREAD_NAME}
                placeholder="例如：三重心门 / 我们的关系"
                onChange={(event) => updateDraft({ name: event.target.value })}
                data-testid="spread-editor-name"
              />
            </label>
            <label className="se-field">
              <span>副标题 / 一句话说明</span>
              <input
                type="text"
                value={draft.subtitle}
                maxLength={40}
                placeholder="例如：看见彼此，也看见关系"
                onChange={(event) => updateDraft({ subtitle: event.target.value })}
                data-testid="spread-editor-subtitle"
              />
            </label>
          </div>

          <div className="se-stage-wrap">
            <div className="se-stage-head">
              <div>
                <strong>牌位排布</strong>
                <span>在画布上拖动编号牌位调整位置；最多 {MAX_CUSTOM_SPREAD_SLOTS} 张牌位。</span>
              </div>
              <button
                type="button"
                className="btn btn-gold btn-sm"
                onClick={addSlot}
                disabled={draft.slots.length >= MAX_CUSTOM_SPREAD_SLOTS}
                data-testid="spread-editor-add-slot"
              >
                + 添加牌位
              </button>
            </div>
            <div className="se-stage" ref={stageRef} data-testid="spread-editor-stage">
              {stageSlots.map(({ slot, index, left, top, width, height }) => (
                <div
                  key={slot.id}
                  className={`se-slot ${selectedSlot === index ? 'is-selected' : ''}`}
                  style={{
                    left: `${left}%`,
                    top: `${top}%`,
                    width: `${width}%`,
                    height: `${height}%`,
                  }}
                  onPointerDown={(event) => startDrag(event, index)}
                  data-testid={`spread-editor-slot-${index}`}
                  title="按住拖动调整位置"
                >
                  <span className="se-slot-num">{String(index + 1).padStart(2, '0')}</span>
                  <span className="se-slot-diamond" />
                  <span className="se-slot-name">{slot.name || `牌位 ${index + 1}`}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="se-slot-editor">
            <div className="se-slot-editor-head">
              <strong>每张牌的编号、名称与注释</strong>
              <span>发牌前牌位虚影会显示编号和名称；翻开后注释会出现在牌义条里。</span>
            </div>
            <div className="se-slot-rows">
              {draft.slots.map((slot, index) => (
                <div
                  key={slot.id}
                  className={`se-slot-row ${selectedSlot === index ? 'is-selected' : ''}`}
                  data-testid={`spread-editor-slot-row-${index}`}
                  onClick={() => setSelectedSlot(index)}
                >
                  <span className="se-slot-chip">{index + 1}</span>
                  <label className="se-mini-field">
                    <span>牌位名称（编号后的文字）</span>
                    <input
                      type="text"
                      value={slot.name}
                      maxLength={20}
                      placeholder="例如：你的心 / 对方的心 / 关系现状"
                      onChange={(event) => updateSlot(index, { name: event.target.value })}
                      data-testid={`spread-editor-slot-name-${index}`}
                    />
                  </label>
                  <label className="se-mini-field se-mini-field--meaning">
                    <span>这张牌的注释 / 牌义</span>
                    <textarea
                      rows={2}
                      value={slot.meaning}
                      maxLength={180}
                      placeholder="例如：你在这段关系里的真实感受。"
                      onChange={(event) => updateSlot(index, { meaning: event.target.value })}
                      data-testid={`spread-editor-slot-meaning-${index}`}
                    />
                  </label>
                  <label className="se-mini-field se-mini-field--pos">
                    <span>编号标签</span>
                    <select
                      value={slot.labelPos ?? 'top'}
                      onChange={(event) => updateSlot(index, { labelPos: event.target.value === 'bottom' ? 'bottom' : 'top' })}
                      data-testid={`spread-editor-slot-labelpos-${index}`}
                    >
                      <option value="top">牌位上方</option>
                      <option value="bottom">牌位下方</option>
                    </select>
                  </label>
                  <button
                    type="button"
                    className="se-del-btn"
                    title="删除这个牌位"
                    aria-label={`删除第 ${index + 1} 个牌位`}
                    onClick={(event) => {
                      event.stopPropagation();
                      removeSlot(index);
                    }}
                    data-testid={`spread-editor-slot-delete-${index}`}
                  >
                    <Icon name="trash" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {(error || notice) && (
            <div className={`se-message ${error ? 'is-error' : 'is-ok'}`} role="status" data-testid="spread-editor-message">
              {error ?? notice}
            </div>
          )}

          <div className="se-foot">
            <span className="se-foot-note">保存后就像牌组一样存在这台设备里，可保存多套、随时选用或删除。已有牌阵（时间之流等）不会被覆盖。</span>
            <div className="se-foot-actions">
              <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel} data-testid="spread-editor-cancel">
                返回牌阵选择
              </button>
              <button type="button" className="btn btn-gold btn-sm" onClick={save} data-testid="spread-editor-save">
                保存并选用
                <Icon name="chevronRight" />
              </button>
            </div>
          </div>
        </section>
      </div>
    </Modal>
  );
}
