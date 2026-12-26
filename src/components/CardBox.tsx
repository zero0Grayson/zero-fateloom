import type { KeyboardEvent } from 'react';
import type { Phase } from '../types';
import { useDecks } from './DeckProvider';

interface CardBoxProps {
  phase: Phase;
  onOpen: () => void;
  onTakeOut: () => void;
}

const DRAWER_PHASES: Phase[] = ['drawer', 'deckOut', 'shuffling', 'dealing', 'stowing', 'returning'];

/**
 * 牌盒（正式美术图版）：
 * 关闭 → 点盒身，抽屉从下方拉出，牌堆随抽屉一起出现 → 再点抽屉/盒子，牌堆被取到桌面。
 * 发牌结束后牌堆缩小飞回抽屉，抽屉再合上。
 */
export function CardBox({ phase, onOpen, onTakeOut }: CardBoxProps) {
  const { activeDeck } = useDecks();
  const drawerOpen = DRAWER_PHASES.includes(phase);
  const deckInDrawer = phase === 'drawer';
  const actionable = phase === 'closed' || phase === 'drawer';
  const inviting = phase === 'closed';

  const activate = () => {
    if (phase === 'closed') onOpen();
    else if (phase === 'drawer') onTakeOut();
  };
  const handleKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      activate();
    }
  };

  return (
    <div
      className={`card-box card-box--top ${drawerOpen ? 'is-open' : 'is-closed'} ${
        deckInDrawer ? 'has-deck-inside' : ''
      } ${inviting ? 'is-inviting' : ''} ${phase === 'returning' ? 'is-returning' : ''}`}
      data-testid="card-box"
      data-phase={phase}
      data-drawer={drawerOpen ? 'open' : 'closed'}
      role={actionable ? 'button' : undefined}
      tabIndex={actionable ? 0 : -1}
      aria-label={
        phase === 'closed'
          ? '打开牌盒'
          : phase === 'drawer'
            ? '抽屉已弹出，点击取出牌堆'
            : drawerOpen
              ? '牌盒（抽屉打开）'
              : '牌盒（关闭）'
      }
      aria-expanded={drawerOpen}
      onClick={actionable ? activate : undefined}
      onKeyDown={actionable ? handleKey : undefined}
    >
      <div className="box-stage" aria-hidden="true">
        <span className="box-aura" />
        <div className="box-drawer-panel">
          <img className="box-drawer-art" src="/assets/art/box-drawer.png" alt="" draggable={false} />
          <div className={`box-mini-deck ${deckInDrawer ? 'is-visible' : 'is-gone'}`}>
            {[2, 1, 0].map((layer) => (
              <img
                key={layer}
                className="box-mini-card"
                src={activeDeck.backSrc}
                alt=""
                draggable={false}
                style={{
                  transform: `translate(-50%, -50%) translate(${layer * 3}px, ${-layer * 2.4}px) rotate(${
                    layer === 0 ? 0 : layer === 1 ? 2.5 : -2
                  }deg)`,
                  zIndex: 3 - layer,
                }}
              />
            ))}
          </div>
        </div>
        <div className="box-closed-frame">
          <img className="box-art box-art--closed" src="/assets/art/box-closed.png" alt="" draggable={false} />
        </div>
        <div className="box-sparkles">
          <span className="box-spark box-spark--a" />
          <span className="box-spark box-spark--b" />
          <span className="box-spark box-spark--c" />
        </div>
      </div>
    </div>
  );
}
