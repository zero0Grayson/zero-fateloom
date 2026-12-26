import { useEffect, useMemo, useState } from 'react';
import { TAROT_BY_ID } from '../data/tarot';
import type { ReadingRecord } from '../types';
import { Icon } from './Art';
import { Modal } from './Modal';
import { TarotCard } from './TarotCard';

interface HistoryModalProps {
  history: ReadingRecord[];
  onUpdateRecord: (id: string, patch: Partial<ReadingRecord>) => void;
  onDeleteRecord: (id: string) => void;
  onClose: () => void;
}

function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function HistoryDetail({
  record,
  onUpdateRecord,
  onDelete,
}: {
  record: ReadingRecord;
  onUpdateRecord: (id: string, patch: Partial<ReadingRecord>) => void;
  onDelete: (id: string) => void;
}) {
  const [note, setNote] = useState(record.note);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setNote(record.note);
    setSaved(false);
  }, [record.id, record.note]);

  const saveNote = () => {
    onUpdateRecord(record.id, { note });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1600);
  };

  const remove = () => {
    if (window.confirm('确定删除这条占卜记录吗？删除后无法恢复。')) {
      onDelete(record.id);
    }
  };

  return (
    <div className="history-detail" data-testid="history-detail">
      <div className="history-detail-head">
        <div>
          <p className="eyebrow">READING RECORD · {formatDate(record.completedAt)}</p>
          <h3>{record.question}</h3>
          <div className="meta-row">
            <span className="pill pill--small">{record.theme}</span>
            <span className="pill pill--small">
              {record.spreadName} · {record.spreadCount} 张
            </span>
            <span className="pill pill--small">{record.spreadCategory}</span>
            <span className="pill pill--small">{record.spreadDifficulty}</span>
          </div>
        </div>
        <div className="history-detail-actions">
          <button
            type="button"
            className={`btn btn-outline btn-xs fav-btn ${record.favorite ? 'is-fav' : ''}`}
            onClick={() => onUpdateRecord(record.id, { favorite: !record.favorite })}
            aria-pressed={record.favorite}
          >
            <Icon name="heart" />
            {record.favorite ? '已收藏' : '收藏'}
          </button>
          <button type="button" className="btn btn-danger-ghost btn-xs" onClick={remove} data-testid="history-delete">
            <Icon name="trash" />
            删除
          </button>
        </div>
      </div>

      <div className="history-cards">
        {record.cards.map((snapshot, index) => {
          const card = TAROT_BY_ID[snapshot.cardId];
          return (
            <article key={`${snapshot.cardId}-${snapshot.slotIndex}-${index}`} className="history-card-row">
              <div className="history-card-art" aria-hidden="true">
                {card && <TarotCard card={card} faceUp reversed={snapshot.reversed} decorative />}
              </div>
              <div className="history-card-text">
                <div className="history-card-title">
                  <span className="history-slot-index">{String(snapshot.slotIndex + 1).padStart(2, '0')}</span>
                  <strong>{snapshot.positionName}</strong>
                  <span className="history-card-name">{snapshot.nameZh}</span>
                  <span className={`orient-badge ${snapshot.reversed ? 'is-reversed' : 'is-upright'}`}>
                    {snapshot.reversed ? '逆位' : '正位'}
                  </span>
                </div>
                <div className="keyword-row keyword-row--tight">
                  {snapshot.keywords.map((word) => (
                    <span key={word} className="keyword-tag">
                      {word}
                    </span>
                  ))}
                </div>
                <p className="history-meaning">{snapshot.meaning}</p>
                <p className="history-position-meaning">牌位含义：{snapshot.positionMeaning}</p>
              </div>
            </article>
          );
        })}
      </div>

      <div className="history-note">
        <label className="field-label" htmlFor="history-note-input">
          <span>我的笔记</span>
          <small>{note.length}/300</small>
        </label>
        <textarea
          id="history-note-input"
          value={note}
          onChange={(event) => setNote(event.target.value.slice(0, 300))}
          rows={2}
          placeholder="记录此刻的想法、之后的验证，或任何只属于你的备注……"
          data-testid="history-note"
        />
        <div className="history-note-foot">
          <span>{saved ? '笔记已保存' : '保存后再次打开记录仍能看到这份笔记。'}</span>
          <button
            type="button"
            className="btn btn-outline btn-xs"
            onClick={saveNote}
            disabled={note === record.note}
            data-testid="history-save-note"
          >
            <Icon name="check" />
            保存笔记
          </button>
        </div>
      </div>

      {record.chat.length > 0 && (
        <details className="history-chat">
          <summary>当时的对话记录（本地演示解读）· {record.chat.length} 条</summary>
          <div className="history-chat-body">
            {record.chat.map((message) => (
              <div key={message.id} className={`history-chat-msg is-${message.role}`}>
                <span>{message.role === 'user' ? '你' : '引路人'}</span>
                <p>{message.text}</p>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

export function HistoryModal({ history, onUpdateRecord, onDeleteRecord, onClose }: HistoryModalProps) {
  const [selectedId, setSelectedId] = useState<string | null>(history[0]?.id ?? null);
  const [query, setQuery] = useState('');
  const [favOnly, setFavOnly] = useState(false);

  const sorted = useMemo(
    () => [...history].sort((a, b) => b.completedAt - a.completedAt),
    [history],
  );

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return sorted.filter((record) => {
      if (favOnly && !record.favorite) return false;
      if (!keyword) return true;
      return (
        record.question.toLowerCase().includes(keyword) ||
        record.spreadName.toLowerCase().includes(keyword) ||
        record.note.toLowerCase().includes(keyword) ||
        record.cards.some((card) => card.nameZh.toLowerCase().includes(keyword))
      );
    });
  }, [sorted, query, favOnly]);

  useEffect(() => {
    if (selectedId && history.some((record) => record.id === selectedId)) return;
    setSelectedId(filtered[0]?.id ?? null);
  }, [history, filtered, selectedId]);

  const selected = history.find((record) => record.id === selectedId) ?? null;

  const deleteRecord = (id: string) => {
    onDeleteRecord(id);
    setSelectedId((current) => (current === id ? null : current));
  };

  return (
    <Modal className="sheet-modal history-modal" labelledBy="history-title" testId="history-modal" onClose={onClose}>
      <header className="sheet-head">
        <div>
          <p className="eyebrow">BOOK OF READINGS · 占卜记录</p>
          <h2 id="history-title">历史记录</h2>
        </div>
        <div className="sheet-head-right">
          <span className="pill">
            <Icon name="history" />
            已保存 {history.length} 次占卜
          </span>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭历史记录" data-testid="history-close">
            <Icon name="close" />
          </button>
        </div>
      </header>

      <div className="history-layout">
        <aside className="history-side">
          <label className="search-box">
            <Icon name="search" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索问题、牌名或笔记"
              aria-label="搜索历史记录"
            />
          </label>
          <div className="history-filter-row">
            <span>共 {filtered.length} 条</span>
            <button
              type="button"
              className={`chip chip--small ${favOnly ? 'is-active' : ''}`}
              aria-pressed={favOnly}
              onClick={() => setFavOnly((value) => !value)}
            >
              只看收藏
            </button>
          </div>

          {filtered.length === 0 ? (
            <div className="empty-state empty-state--small">
              <Icon name="history" />
              <p>{history.length === 0 ? '还没有保存的占卜。完成一次牌阵并“收纳并保存”，记录就会出现在这里。' : '没有符合条件的记录。'}</p>
            </div>
          ) : (
            <div className="history-list" data-testid="history-list">
              {filtered.map((record) => (
                <button
                  key={record.id}
                  type="button"
                  className={`history-item ${selectedId === record.id ? 'is-active' : ''}`}
                  onClick={() => setSelectedId(record.id)}
                >
                  <span className="history-item-top">
                    <span className="history-item-date">{formatDate(record.completedAt)}</span>
                    {record.favorite && (
                      <span className="history-item-fav" aria-label="已收藏">
                        <Icon name="heart" />
                      </span>
                    )}
                  </span>
                  <strong>{record.question}</strong>
                  <span className="history-item-meta">
                    {record.spreadName} · {record.spreadCount} 张 · {record.theme}
                  </span>
                </button>
              ))}
            </div>
          )}
        </aside>

        <main className="history-main">
          {selected ? (
            <HistoryDetail
              key={selected.id}
              record={selected}
              onUpdateRecord={onUpdateRecord}
              onDelete={deleteRecord}
            />
          ) : (
            <div className="empty-state">
              <Icon name="history" />
              <p>完成一次占卜并收纳牌组后，这里会完整保存你的问题、牌阵、正逆位与本地牌义。</p>
            </div>
          )}
        </main>
      </div>
    </Modal>
  );
}
