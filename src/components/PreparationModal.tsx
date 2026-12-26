import { useMemo, useState } from 'react';
import { SPREADS, SPREAD_BY_ID, THEMES, type Spread, type SpreadCategory, type Theme } from '../data/spreads';
import { loadCustomSpreads, resolveSpread, type CustomSpread } from '../lib/customSpreads';
import { Icon } from './Art';
import { CustomSpreadEditor } from './CustomSpreadEditor';
import { Modal } from './Modal';
import { SpreadMini } from './SpreadMini';

interface PreparationModalProps {
  initialQuestion: string;
  initialTheme: Theme;
  initialSpreadId: string;
  locked: boolean;
  started: boolean;
  hasProgress: boolean;
  onConfirm: (data: { question: string; theme: Theme; spreadId: string }) => void;
  onClose: () => void;
  onAbandon: () => void;
}

const CATEGORY_ORDER: SpreadCategory[] = ['基础', '爱情', '事业', '决策', '深度', '特殊', '自定义'];
const DEFAULT_QUESTION = '请为我指引此刻的方向';

export function PreparationModal({
  initialQuestion,
  initialTheme,
  initialSpreadId,
  locked,
  started,
  hasProgress,
  onConfirm,
  onClose,
  onAbandon,
}: PreparationModalProps) {
  const [question, setQuestion] = useState(initialQuestion);
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [spreadId, setSpreadId] = useState(initialSpreadId);
  const [category, setCategory] = useState<'全部' | SpreadCategory>('全部');
  const [customSpreads, setCustomSpreads] = useState<CustomSpread[]>(() => [...loadCustomSpreads()]);
  const [editorOpen, setEditorOpen] = useState(false);

  const selectedSpread = resolveSpread(spreadId) ?? SPREAD_BY_ID.three;
  const visibleSpreads = useMemo(() => {
    const all: Spread[] = [...SPREADS, ...customSpreads];
    return all
      .filter((spread) => category === '全部' || spread.category === category)
      .sort((a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category));
  }, [category, customSpreads]);

  const handleCustomListChange = (next: CustomSpread[]) => {
    setCustomSpreads(next);
    if (spreadId.startsWith('custom-spread-') && !next.some((spread) => spread.id === spreadId)) {
      setSpreadId('three');
    }
  };

  const handleCustomSelect = (spread: Spread) => {
    setSpreadId(spread.id);
    setEditorOpen(false);
  };

  const canSubmit = !locked;

  const handleSubmit = () => {
    if (!canSubmit) {
      onClose();
      return;
    }
    onConfirm({
      question: question.trim() || DEFAULT_QUESTION,
      theme,
      spreadId,
    });
  };

  return (
    <>
    <Modal className="prep-modal" labelledBy="prep-title" testId="prep-modal" onClose={onClose} dismissible>
      <div className="prep-head">
        <div>
          <p className="eyebrow">DESTINY PREPARATION · 占卜准备</p>
          <h2 id="prep-title">{started && locked ? '这一次的织线已经落下' : '在织线之前，先问自己'}</h2>
        </div>
        <div className="prep-head-right">
          {started && locked && (
            <span className="pill pill--locked">
              <Icon name="lock" />
              进行中 · 已锁定
            </span>
          )}
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭占卜准备">
            <Icon name="close" />
          </button>
        </div>
      </div>

      <div className="prep-body">
        <div className="prep-left">
          <label className="field-label" htmlFor="prep-question">
            <span>你想问命运什么？</span>
            <small>{question.length}/80</small>
          </label>
          <textarea
            id="prep-question"
            className="question-input"
            value={question}
            onChange={(event) => setQuestion(event.target.value.slice(0, 80))}
            placeholder="例如：我该如何看待目前的工作方向？"
            rows={2}
            maxLength={80}
            disabled={locked}
            data-testid="prep-question"
          />
          <p className="field-help">不必写得很完整，把此刻最在意的那件事写下来就好。留空会使用「{DEFAULT_QUESTION}」。</p>

          <div className="theme-block">
            <span className="field-label field-label--simple">这次想看的主题</span>
            <div className="theme-chips" role="group" aria-label="占卜主题">
              {THEMES.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`chip ${theme === item ? 'is-active' : ''}`}
                  aria-pressed={theme === item}
                  disabled={locked}
                  onClick={() => setTheme(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="prep-selected-note">
            <span className="prep-selected-icon" aria-hidden="true">
              <Icon name="cards" />
            </span>
            <div>
              <strong>
                {selectedSpread.name} · {selectedSpread.count} 张 · {selectedSpread.difficulty}
              </strong>
              <p>{locked ? '牌局进行中，牌阵与问题已锁定；收纳保存后即可开始新的一次占卜。' : selectedSpread.description}</p>
            </div>
          </div>
        </div>

        <div className="prep-right">
          <div className="prep-right-head">
            <div>
              <span className="field-label field-label--simple">选择牌阵</span>
              <p className="field-help field-help--tight">
                {locked ? '进行中的牌阵已锁定' : '所有牌位都由同一套数据坐标真实计算，桌面与编辑器共用。'}
              </p>
            </div>
            <div className="category-chips" role="group" aria-label="牌阵分类">
              {(['全部', ...CATEGORY_ORDER] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`chip chip--small ${category === item ? 'is-active' : ''}`}
                  aria-pressed={category === item}
                  onClick={() => setCategory(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="custom-spread-entry"
            data-testid="custom-spread-entry"
            disabled={locked}
            onClick={() => {
              if (!locked) setEditorOpen(true);
            }}
          >
            <span className="custom-spread-entry-icon" aria-hidden="true">
              <Icon name="edit" />
            </span>
            <span className="custom-spread-entry-text">
              <strong>自定义牌阵</strong>
              <small>
                {locked
                  ? '当前牌局已锁定，收纳保存后可以编辑自定义牌阵'
                  : '进入编辑页面：自己排牌位，给每张牌写编号、名称和注释；可保存多套、命名或删除'}
              </small>
            </span>
            <Icon name="chevronRight" />
          </button>

          {visibleSpreads.length === 0 && category === '自定义' && (
            <p className="prep-empty-note">还没有自定义牌阵。点上面的「自定义牌阵」进入编辑页面，保存后会出现在这里。</p>
          )}

          <div className="spread-grid" data-testid="spread-grid">
            {visibleSpreads.map((spread) => {
              const active = spread.id === spreadId;
              return (
                <button
                  key={spread.id}
                  type="button"
                  className={`spread-tile ${active ? 'is-selected' : ''}`}
                  aria-pressed={active}
                  disabled={locked && !active}
                  data-testid={`spread-${spread.id}`}
                  onClick={() => {
                    if (!locked) setSpreadId(spread.id);
                  }}
                >
                  <div className="spread-tile-preview">
                    <SpreadMini spread={spread} width={92} height={58} />
                  </div>
                  <div className="spread-tile-text">
                    <strong>{spread.name}</strong>
                    <span>
                      {spread.count} 张 · {spread.category} · {spread.difficulty}
                    </span>
                    <small>{spread.subtitle}</small>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="prep-foot">
        <div className="prep-foot-left">
          {hasProgress && (
            <button type="button" className="btn btn-danger-ghost btn-sm" onClick={onAbandon} data-testid="abandon-btn">
              <Icon name="trash" />
              放弃本次占卜
            </button>
          )}
          <span className="prep-foot-note">
            <Icon name="lock" />
            问题与记录只保存在这台设备上
          </span>
        </div>
        <div className="prep-foot-actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            {locked ? '返回牌桌' : '先看看桌面'}
          </button>
          {!locked && (
            <button type="button" className="btn btn-gold btn-sm" onClick={handleSubmit} data-testid="prep-confirm">
              {started ? '保存设置' : '开始占卜'}
              <Icon name="chevronRight" />
            </button>
          )}
        </div>
      </div>
    </Modal>
    {editorOpen && (
      <CustomSpreadEditor
        initialSpreads={customSpreads}
        initialEditId={spreadId.startsWith('custom-spread-') ? spreadId : null}
        onCancel={() => setEditorOpen(false)}
        onSelect={handleCustomSelect}
        onListChange={handleCustomListChange}
      />
    )}
    </>
  );
}
