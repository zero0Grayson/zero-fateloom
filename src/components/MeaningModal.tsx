import type { Spread } from '../data/spreads';
import { MEANING_SOURCE, TAROT_BY_ID } from '../data/tarot';
import type { DrawnCard } from '../types';
import { Icon } from './Art';
import { Modal } from './Modal';
import { TarotCard } from './TarotCard';

interface MeaningModalProps {
  spread: Spread;
  question: string;
  drawn: DrawnCard[];
  onAskAI: () => void;
  onClose: () => void;
}

export function MeaningModal({ spread, question, drawn, onAskAI, onClose }: MeaningModalProps) {
  const ordered = [...drawn].sort((a, b) => a.slotIndex - b.slotIndex);

  return (
    <Modal className="sheet-modal meanings-modal" labelledBy="meanings-title" testId="meanings-modal" onClose={onClose}>
      <header className="sheet-head">
        <div>
          <p className="eyebrow">SPREAD MEANINGS · 全部牌意</p>
          <h2 id="meanings-title">{spread.name} · 全部牌意</h2>
          <p className="sheet-sub">问题：{question || '请为我指引此刻的方向'}</p>
        </div>
        <div className="sheet-head-right">
          <button type="button" className="btn btn-ghost btn-xs" onClick={onClose} aria-label="关闭全部牌意">
            <Icon name="close" />
            收起
          </button>
        </div>
      </header>

      <div className="meanings-body">
        <div className="meanings-grid">
          {ordered.map((item) => {
            const card = TAROT_BY_ID[item.cardId];
            const slot = spread.slots[item.slotIndex];
            if (!card || !slot) return null;
            return (
              <article key={item.slotIndex} className="meaning-row" data-testid={`meaning-row-${item.slotIndex}`}>
                <div className="meaning-row-art" aria-hidden="true">
                  <TarotCard card={card} faceUp reversed={item.reversed} decorative />
                </div>
                <div className="meaning-row-text">
                  <div className="meaning-row-head">
                    <span className="history-slot-index">{String(item.slotIndex + 1).padStart(2, '0')}</span>
                    <strong className="meaning-pos">{slot.name}</strong>
                    <span className={`orient-badge ${item.reversed ? 'is-reversed' : 'is-upright'}`}>
                      {item.reversed ? '逆位' : '正位'}
                    </span>
                  </div>
                  <h3>
                    {card.nameZh} <small>{card.nameEn}</small>
                  </h3>
                  <div className="keyword-row keyword-row--tight">
                    {card.keywords.map((word) => (
                      <span key={word} className="keyword-tag">
                        {word}
                      </span>
                    ))}
                  </div>
                  <p className="meaning-text">{item.reversed ? card.reversed : card.upright}</p>
                  <p className="meaning-pos-text">
                    <span>牌位</span>
                    {slot.meaning}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
        <p className="source-note source-note--center">{MEANING_SOURCE}</p>
      </div>

      <div className="meanings-foot">
        <span className="meanings-foot-note">牌义是理解牌面的起点，真正重要的是它如何与你的处境对话。</span>
        <div className="meanings-foot-actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            回到牌桌
          </button>
          <button type="button" className="btn btn-gold btn-sm" onClick={onAskAI} data-testid="meanings-ask-ai">
            <Icon name="spark" />
            打开 AI 解读
          </button>
        </div>
      </div>
    </Modal>
  );
}
