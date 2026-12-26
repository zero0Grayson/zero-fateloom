import type { CSSProperties } from 'react';
import type { Phase } from '../types';
import { useDecks } from './DeckProvider';

interface TableDeckProps {
  phase: Phase;
  remaining: number;
  total: number;
  drawnCount: number;
  /** 当前牌阵的牌宽（像素）：取出的牌堆要和发到牌位上的牌差不多大 */
  cardWidth: number;
  onShuffle: () => void;
  /** 抽屉中点击牌堆时的回调，从抽屉取出牌堆进入 deckOut 状态 */
  onDrawerTakeOut?: () => void;
}

const DECK_PHASES: Phase[] = ['deckOut', 'shuffling', 'dealing', 'stowing'];

/** 桌面中央 / 左下角的可交互牌堆：点一下洗牌，随后自动逐张发牌。 */
export function TableDeck({ phase, remaining, total, drawnCount, cardWidth, onShuffle, onDrawerTakeOut }: TableDeckProps) {
  const { activeDeck } = useDecks();
  if (!DECK_PHASES.includes(phase)) return null;

  const isDrawer = phase === 'drawer';
  const isDeckOut = phase === 'deckOut';
  const clickable = isDeckOut || isDrawer;
  const stackLayers = [3, 2, 1, 0];
  const busy = phase === 'shuffling';
  const deckStyle = { '--deal-w': `${Math.max(48, Math.min(224, cardWidth || 120))}px` } as CSSProperties;

  const onClickHandler = isDrawer ? (onDrawerTakeOut ? () => onDrawerTakeOut() : undefined) : () => onShuffle();
  const onKeyDownHandler = (event: React.KeyboardEvent) => {
    if (clickable && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      if (isDrawer) {
        onDrawerTakeOut?.();
      } else {
        onShuffle();
      }
    }
  };

  return (
    <div className="deal-deck-layer" aria-live="off">
      <div className={`deal-deck deal-deck--${phase}`} data-testid="deal-deck-wrap" style={deckStyle}>
        <div
          className={`deal-stack ${clickable ? 'is-clickable' : ''} ${busy ? 'is-shuffling' : ''}`}
          data-testid="deck-stack"
          role={clickable ? 'button' : undefined}
          tabIndex={clickable ? 0 : -1}
          aria-label={
            clickable
              ? isDrawer
                ? '抽屉中的牌堆，点击取出开始洗牌'
                : `牌堆，${total} 张，点击洗牌并按牌阵发牌`
              : phase === 'shuffling'
                ? '正在洗牌'
                : phase === 'dealing'
                  ? `正在发牌，剩余 ${remaining} 张`
                  : '牌堆正在回到牌盒'
          }
          onClick={onClickHandler}
          onKeyDown={onKeyDownHandler}
        >
          {stackLayers.map((layer) => (
            <div
              key={layer}
              className="deal-layer"
              style={{
                transform: `translate(${layer * 1.8}px, ${-layer * 2}px) rotate(${layer * -0.7}deg)`,
              }}
            >
              <img src={activeDeck.backSrc} alt="" draggable={false} />
            </div>
          ))}
          {clickable && <span className="deck-pulse" aria-hidden="true" />}
        </div>

        {busy && (
          <div className="shuffle-stage" aria-hidden="true">
            {[0, 1, 2].map((pile) => (
              <div key={pile} className={`shuffle-pile shuffle-pile--${pile}`}>
                {[2, 1, 0].map((layer) => (
                  <img
                    key={layer}
                    src={activeDeck.backSrc}
                    alt=""
                    draggable={false}
                    style={{ transform: `translate(${layer * 1.5}px, ${-layer * 1.6}px)` }}
                  />
                ))}
              </div>
            ))}
            <div className="shuffle-glimmer" />
          </div>
        )}

        <div className="deal-caption" data-testid="deck-caption">
          {phase === 'deckOut' && (
            <>
              <strong>点一下牌堆 · 洗牌</strong>
              <span>洗牌后会自动逐张发到牌阵上</span>
            </>
          )}
          {phase === 'shuffling' && (
            <>
              <strong>洗牌中…</strong>
              <span>牌序正在真实交错</span>
            </>
          )}
          {phase === 'dealing' && (
            <>
              <strong>发牌中 {drawnCount} / {total}</strong>
              <span>余 {remaining} 张</span>
            </>
          )}
          {phase === 'stowing' && (
            <>
              <strong>牌堆回盒中…</strong>
              <span>收好牌后就可以逐张翻开</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
