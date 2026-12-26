import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { ALL_CARD_IDS } from '../data/tarot';
import {
  BUILTIN_BACK_CHOICES,
  downloadBytes,
  exportDeckZip,
  importDeckZip,
  readAndMatchFaces,
  readDeckBack,
  uidDeck,
  type DeckDef,
} from '../lib/decks';
import { Icon } from './Art';
import { useDecks } from './DeckProvider';
import { Modal } from './Modal';

interface DecksModalProps {
  onClose: () => void;
  onToast: (text: string) => void;
}

type BackMode = 'loom-i' | 'loom-ii' | 'upload';

function backModeOf(deck: DeckDef | null): BackMode {
  if (!deck) return 'loom-i';
  if (deck.backSrc === BUILTIN_BACK_CHOICES[0].src) return 'loom-i';
  if (deck.backSrc === BUILTIN_BACK_CHOICES[1].src) return 'loom-ii';
  return 'upload';
}

function faceSummary(deck: DeckDef): string {
  const count = deck.faces ? ALL_CARD_IDS.filter((id) => deck.faces?.[id]).length : 0;
  return count === 78 ? '78 张自定义牌面' : '内置矢量占位牌面';
}

export function DecksModal({ onClose, onToast }: DecksModalProps) {
  const { decks, activeDeck, loaded, chooseDeck, saveDeck, deleteDeck } = useDecks();
  const builtinDecks = decks.filter((deck) => deck.source === 'builtin');
  const customDecks = decks.filter((deck) => deck.source === 'custom');

  const [editingId, setEditingId] = useState<string | null>(null);
  const editingDeck = editingId ? customDecks.find((deck) => deck.id === editingId) ?? null : null;
  const [name, setName] = useState('');
  const [backMode, setBackMode] = useState<BackMode>('loom-i');
  const [backUpload, setBackUpload] = useState<string | null>(null);
  const [backInfo, setBackInfo] = useState('');
  const [backError, setBackError] = useState('');
  const [newFaces, setNewFaces] = useState<Record<string, string> | null>(null);
  const [faceInfo, setFaceInfo] = useState('');
  const [faceError, setFaceError] = useState('');
  const [faceProgress, setFaceProgress] = useState<{ done: number; total: number } | null>(null);
  const [allowOrder, setAllowOrder] = useState(false);
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [zipError, setZipError] = useState('');
  const [exportingId, setExportingId] = useState<string | null>(null);

  const backInputRef = useRef<HTMLInputElement | null>(null);
  const faceInputRef = useRef<HTMLInputElement | null>(null);
  const faceFilesRef = useRef<File[]>([]);
  const zipInputRef = useRef<HTMLInputElement | null>(null);

  const backChoices = useMemo(() => [...BUILTIN_BACK_CHOICES], []);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setBackMode('loom-i');
    setBackUpload(null);
    setBackInfo('');
    setBackError('');
    setNewFaces(null);
    setFaceInfo('');
    setFaceError('');
    setFaceProgress(null);
    setAllowOrder(false);
    setFormError('');
    faceFilesRef.current = [];
    if (backInputRef.current) backInputRef.current.value = '';
    if (faceInputRef.current) faceInputRef.current.value = '';
  };

  const startEdit = (deck: DeckDef) => {
    resetForm();
    setEditingId(deck.id);
    setName(deck.name);
    setBackMode(backModeOf(deck));
    setBackUpload(backModeOf(deck) === 'upload' ? deck.backSrc : null);
    setBackInfo(backModeOf(deck) === 'upload' ? '当前正在使用你上传的牌背' : '');
    if (deck.faces) {
      setFaceInfo(`已保存 78 张自定义牌面；重新选择整套 78 张可替换。`);
    }
  };

  const chooseBackFile = async (file: File) => {
    setBackError('');
    setBackInfo('正在校验图片…');
    const read = await readDeckBack(file);
    if (!read.ok) {
      setBackError(read.error);
      setBackInfo('');
      return;
    }
    setBackUpload(read.src);
    setBackMode('upload');
    setBackInfo(`已校验：${read.width}×${read.height}${read.animated ? ' · 动图' : ''} · 约 ${Math.round(read.bytes / 1024)} KB`);
  };

  const onBackInput = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) void chooseBackFile(file);
  };

  const processFaceFiles = async (files: File[], orderFallback: boolean) => {
    faceFilesRef.current = files;
    setFaceError('');
    setFaceInfo('');
    setNewFaces(null);
    if (files.length === 0) return;
    setBusy(true);
    setFaceProgress({ done: 0, total: files.length });
    try {
      const result = await readAndMatchFaces(files, orderFallback, (done, total) => {
        setFaceProgress({ done, total });
      });
      if (!result.ok) {
        setFaceError(result.error);
      } else {
        setNewFaces(result.faces);
        setFaceInfo(`已校验并匹配 78 / 78 张牌面。保存后整套牌面会被压缩并存入本机牌组库。`);
      }
    } finally {
      setFaceProgress(null);
      setBusy(false);
    }
  };

  const onFaceInput = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    faceFilesRef.current = files;
    void processFaceFiles(files, allowOrder);
  };

  const onToggleOrder = (checked: boolean) => {
    setAllowOrder(checked);
    if (faceFilesRef.current.length > 0) void processFaceFiles(faceFilesRef.current, checked);
  };

  const save = async () => {
    setFormError('');
    const trimmed = name.trim();
    if (!trimmed) {
      setFormError('先给这套牌组起个名字吧，例如「我的星夜牌组」。');
      return;
    }
    let backSrc = '';
    if (backMode === 'upload') {
      if (!backUpload) {
        setFormError('请先上传一张牌背图片，或选择内置的牌背 I / II。');
        return;
      }
      backSrc = backUpload;
    } else {
      backSrc = backChoices.find((choice) => choice.id === backMode)?.src ?? backChoices[0].src;
    }
    const now = Date.now();
    const faces = newFaces ?? editingDeck?.faces ?? null;
    const deck: DeckDef = {
      id: editingId ?? uidDeck('custom'),
      name: trimmed.slice(0, 32),
      backSrc,
      source: 'custom',
      faces,
      createdAt: editingDeck?.createdAt ?? now,
      updatedAt: now,
      note: faces ? '自定义牌背 + 完整 78 张自定义牌面' : '自定义牌背 + 内置矢量占位牌面（未上传牌面）',
    };
    setBusy(true);
    const ok = await saveDeck(deck);
    setBusy(false);
    if (!ok) {
      setFormError('写入本机牌组库失败，可能是浏览器存储空间不足。请清理空间或换一个浏览器再试。');
      return;
    }
    chooseDeck(deck.id);
    onToast(`牌组「${deck.name}」已保存，并切换为当前牌组。`);
    resetForm();
  };

  const remove = async (deck: DeckDef) => {
    if (!window.confirm(`确定删除自定义牌组「${deck.name}」吗？该牌组保存的牌背与牌面会一并从本机移除，无法恢复。`)) return;
    const ok = await deleteDeck(deck.id);
    if (!ok) {
      onToast('删除失败：没有找到这套自定义牌组。');
      return;
    }
    if (editingId === deck.id) resetForm();
    onToast(`已删除自定义牌组「${deck.name}」。`);
  };

  const exportDeck = async (deck: DeckDef) => {
    if (exportingId) return;
    setExportingId(deck.id);
    try {
      const bytes = await exportDeckZip(deck);
      const safeName = deck.name.replace(/[\\/:*?"<>|]/g, '_');
      downloadBytes(bytes, `${safeName}.fateloom-deck.zip`, 'application/zip');
      onToast(`已导出「${deck.name}」的 ZIP 牌组包。`);
    } catch (error) {
      onToast(error instanceof Error ? `导出失败：${error.message}` : '导出失败。');
    } finally {
      setExportingId(null);
    }
  };

  const importZip = async (file: File) => {
    setZipError('');
    setBusy(true);
    try {
      const result = await importDeckZip(file, decks.map((deck) => deck.id));
      if (!result.ok) {
        setZipError(result.error);
        return;
      }
      const ok = await saveDeck(result.deck);
      if (!ok) {
        setZipError('写入本机牌组库失败，无法保存导入的牌组。');
        return;
      }
      chooseDeck(result.deck.id);
      onToast(`已导入牌组「${result.deck.name}」并切换为当前牌组。`);
    } catch (error) {
      setZipError(error instanceof Error ? `导入失败：${error.message}` : '导入失败。');
    } finally {
      setBusy(false);
      if (zipInputRef.current) zipInputRef.current.value = '';
    }
  };

  const selectedBackPreview = backMode === 'upload' ? backUpload : backChoices.find((choice) => choice.id === backMode)?.src;
  const editingFaceCount = editingDeck?.faces ? ALL_CARD_IDS.filter((id) => editingDeck.faces?.[id]).length : 0;
  const canSave = Boolean(name.trim()) && !busy && !faceProgress;

  return (
    <Modal className="decks-modal sheet-modal" labelledBy="decks-title" testId="decks-modal" onClose={onClose}>
      <div className="sheet-head">
        <div>
          <p className="eyebrow">TAROT DECKS · 牌组库</p>
          <h2 id="decks-title">我的塔罗牌组</h2>
          <p className="sheet-sub">默认提供两款你给的牌背；也可以上传牌背与整套 78 张牌面，命名后保存成多套自己的牌组。</p>
        </div>
        <div className="sheet-head-right">
          <input
            ref={zipInputRef}
            type="file"
            accept=".zip,application/zip"
            className="sr-only"
            data-testid="deck-import-input"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void importZip(file);
            }}
          />
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={busy}
            data-testid="deck-import-btn"
            onClick={() => zipInputRef.current?.click()}
          >
            <Icon name="arrowUp" />
            导入 ZIP 牌组
          </button>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭牌组库">
            <Icon name="close" />
          </button>
        </div>
      </div>

      <div className="decks-layout">
        <aside className="decks-side" aria-label="牌组列表">
          <div className="decks-group">
            <h3>内置牌组</h3>
            {builtinDecks.map((deck) => {
              const active = activeDeck.id === deck.id;
              return (
                <div
                  key={deck.id}
                  className={`deck-row ${active ? 'is-active' : ''}`}
                  data-testid={`deck-option-${deck.id}`}
                  data-active={active ? 'true' : 'false'}
                >
                  <div className="deck-row-back">
                    <img src={deck.backSrc} alt={`${deck.name} 牌背`} draggable={false} />
                  </div>
                  <div className="deck-row-text">
                    <strong>{deck.name}</strong>
                    <span>{deck.note}</span>
                  </div>
                  <div className="deck-row-actions">
                    {active ? (
                      <span className="deck-badge is-on">
                        <Icon name="check" />
                        使用中
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-gold btn-xs"
                        data-testid={`deck-use-${deck.id}`}
                        onClick={() => {
                          chooseDeck(deck.id);
                          onToast(`已切换到牌组「${deck.name}」。`);
                        }}
                      >
                        使用
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="decks-group">
            <h3>
              我的自定义牌组
              <small>{loaded ? `共 ${customDecks.length} 套` : '读取中…'}</small>
            </h3>
            {customDecks.length === 0 && (
              <p className="decks-empty">
                还没有自定义牌组。点右侧「新建自定义牌组」，可以只换牌背，也可以上传整套 78 张牌面。
              </p>
            )}
            {customDecks.map((deck) => {
              const active = activeDeck.id === deck.id;
              return (
                <div
                  key={deck.id}
                  className={`deck-row ${active ? 'is-active' : ''}`}
                  data-testid={`deck-option-${deck.id}`}
                  data-active={active ? 'true' : 'false'}
                >
                  <div className="deck-row-back">
                    <img src={deck.backSrc} alt={`${deck.name} 牌背`} draggable={false} />
                  </div>
                  <div className="deck-row-text">
                    <strong>{deck.name}</strong>
                    <span>
                      {faceSummary(deck)} · {new Date(deck.updatedAt).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="deck-row-actions">
                    {active ? (
                      <span className="deck-badge is-on">
                        <Icon name="check" />
                        使用中
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-gold btn-xs"
                        data-testid={`deck-use-${deck.id}`}
                        onClick={() => {
                          chooseDeck(deck.id);
                          onToast(`已切换到自定义牌组「${deck.name}」。`);
                        }}
                      >
                        使用
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      data-testid={`deck-edit-${deck.id}`}
                      onClick={() => startEdit(deck)}
                    >
                      <Icon name="edit" />
                      编辑
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      disabled={exportingId === deck.id}
                      data-testid={`deck-export-${deck.id}`}
                      onClick={() => void exportDeck(deck)}
                    >
                      <Icon name="arrowDown" />
                      {exportingId === deck.id ? '导出中…' : '导出'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-ghost btn-xs"
                      data-testid={`deck-delete-${deck.id}`}
                      onClick={() => void remove(deck)}
                    >
                      <Icon name="trash" />
                      删除
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {zipError && (
            <p className="deck-error" role="alert" data-testid="deck-zip-error">
              {zipError}
            </p>
          )}
        </aside>

        <section className="deck-builder" aria-label="新建或编辑自定义牌组">
          <div className="deck-builder-head">
            <div>
              <h3>{editingDeck ? `编辑牌组：${editingDeck.name}` : '新建自定义牌组'}</h3>
              <p>牌背 + 牌面整套保存；以后在任意占卜里切换牌组，已完成的历史记录不会改变。</p>
            </div>
            {editingDeck && (
              <button type="button" className="btn btn-ghost btn-xs" onClick={resetForm} data-testid="deck-new-btn">
                <Icon name="plus" />
                新建另一套
              </button>
            )}
          </div>

          <div className="deck-form">
            <label className="deck-field">
              <span className="field-label field-label--simple">牌组名称</span>
              <input
                type="text"
                value={name}
                maxLength={32}
                placeholder="例如：星夜牌组 / 我画的韦特牌"
                onChange={(event) => setName(event.target.value)}
                data-testid="deck-name"
              />
            </label>

            <div className="deck-field">
              <span className="field-label field-label--simple">牌背图片（必选）</span>
              <div className="deck-back-picker">
                {backChoices.map((choice) => (
                  <button
                    key={choice.id}
                    type="button"
                    className={`deck-back-choice ${backMode === choice.id ? 'is-selected' : ''}`}
                    aria-pressed={backMode === choice.id}
                    data-testid={`deck-back-${choice.id}`}
                    onClick={() => {
                      setBackMode(choice.id as BackMode);
                      setBackError('');
                      setBackInfo('');
                    }}
                  >
                    <img src={choice.src} alt="" draggable={false} />
                    <span>{choice.label}</span>
                  </button>
                ))}
                <button
                  type="button"
                  className={`deck-back-choice deck-back-upload ${backMode === 'upload' ? 'is-selected' : ''}`}
                  aria-pressed={backMode === 'upload'}
                  data-testid="deck-back-upload"
                  onClick={() => backInputRef.current?.click()}
                >
                  {backUpload ? (
                    <img src={backUpload} alt="" draggable={false} />
                  ) : (
                    <span className="deck-upload-plus" aria-hidden="true">
                      <Icon name="image" />
                    </span>
                  )}
                  <span>上传自定义牌背</span>
                </button>
                <div className="deck-back-preview" aria-hidden="true">
                  {selectedBackPreview ? <img src={selectedBackPreview} alt="" draggable={false} /> : <span>牌背预览</span>}
                </div>
              </div>
              <input
                ref={backInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="sr-only"
                data-testid="deck-back-input"
                onChange={onBackInput}
              />
              {backError && (
                <p className="deck-error" role="alert" data-testid="deck-back-error">
                  {backError}
                </p>
              )}
              {backInfo && !backError && (
                <p className="deck-ok" data-testid="deck-back-info">
                  {backInfo}
                </p>
              )}
            </div>

            <div className="deck-field">
              <span className="field-label field-label--simple">整套牌面图片（78 张，可选）</span>
              <div className="deck-face-row">
                <input
                  ref={faceInputRef}
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="sr-only"
                  data-testid="deck-face-input"
                  onChange={onFaceInput}
                />
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={busy}
                  data-testid="deck-face-btn"
                  onClick={() => faceInputRef.current?.click()}
                >
                  <Icon name="image" />
                  {newFaces ? '重新选择 78 张牌面' : '选择 78 张牌面图片'}
                </button>
                <label className="deck-check">
                  <input
                    type="checkbox"
                    checked={allowOrder}
                    data-testid="deck-order-fallback"
                    onChange={(event) => onToggleOrder(event.target.checked)}
                  />
                  <span>不支持文件名识别时，按选择顺序对应牌表顺序</span>
                </label>
              </div>
              <p className="deck-help">
                建议 700×1200（7:12）。文件名包含牌名或牌 ID 即可自动识别，例如 <code>愚者.png</code>、<code>major-00.png</code>、
                <code>wands-01.png</code>（牌 ID 对照见牌库）。逆位由同一张牌面旋转 180° 显示，不需要另做逆位图。超过
                1100 KB 的静态图会自动等比压缩；GIF 会保留动画帧。不上传牌面时，将使用内置矢量占位牌面，之后可点「编辑」补全。
              </p>
              {faceProgress && (
                <p className="deck-ok" data-testid="deck-face-progress">
                  正在校验图片 {faceProgress.done} / {faceProgress.total}…
                </p>
              )}
              {faceError && (
                <p className="deck-error" role="alert" data-testid="deck-face-error">
                  {faceError}
                </p>
              )}
              {faceInfo && !faceError && (
                <p className="deck-ok" data-testid="deck-face-info">
                  {faceInfo}
                </p>
              )}
              {!newFaces && editingDeck && editingFaceCount > 0 && !faceError && (
                <p className="deck-ok">当前牌组已保存 {editingFaceCount} 张自定义牌面；不重新选择则保持不变。</p>
              )}
            </div>

            {formError && (
              <p className="deck-error" role="alert" data-testid="deck-form-error">
                {formError}
              </p>
            )}

            <div className="deck-form-foot">
              <span className="deck-form-note">
                <Icon name="lock" />
                图片只保存在这台设备的浏览器里，不会上传到网络
              </span>
              <div className="deck-form-actions">
                <button type="button" className="btn btn-ghost btn-sm" onClick={resetForm}>
                  清空
                </button>
                <button
                  type="button"
                  className="btn btn-gold btn-sm"
                  disabled={!canSave}
                  onClick={() => void save()}
                  data-testid="deck-save"
                >
                  <Icon name="check" />
                  {editingDeck ? '保存修改并设为当前牌组' : '保存为自定义牌组并使用'}
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </Modal>
  );
}
