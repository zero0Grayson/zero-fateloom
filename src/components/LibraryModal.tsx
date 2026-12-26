import { useEffect, useMemo, useState } from 'react';
import { MEANING_SOURCE, TAROT_BY_ID, TAROT_CARDS, type SuitKey } from '../data/tarot';
import { Icon } from './Art';
import { Modal } from './Modal';
import { TarotCard } from './TarotCard';

type FilterKey = 'all' | SuitKey | 'fav';

const FILTERS: Array<{ key: FilterKey; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'major', label: '大阿卡纳' },
  { key: 'wands', label: '权杖' },
  { key: 'cups', label: '圣杯' },
  { key: 'swords', label: '宝剑' },
  { key: 'pentacles', label: '星币' },
  { key: 'fav', label: '我的收藏' },
];

interface LibraryModalProps {
  favorites: string[];
  onToggleFavorite: (cardId: string) => void;
  onClose: () => void;
}

export function LibraryModal({ favorites, onToggleFavorite, onClose }: LibraryModalProps) {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>('major-00');
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomReversed, setZoomReversed] = useState(false);

  const selectedIndex = Math.max(0, TAROT_CARDS.findIndex((card) => card.id === selectedId));
  const stepZoom = (delta: number) => {
    const next = TAROT_CARDS[(selectedIndex + delta + TAROT_CARDS.length) % TAROT_CARDS.length];
    setSelectedId(next.id);
    setZoomReversed(false);
  };

  useEffect(() => {
    if (!zoomOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        setZoomOpen(false);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setSelectedId((id) => {
          const i = Math.max(0, TAROT_CARDS.findIndex((card) => card.id === id));
          return TAROT_CARDS[(i - 1 + TAROT_CARDS.length) % TAROT_CARDS.length].id;
        });
        setZoomReversed(false);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        setSelectedId((id) => {
          const i = Math.max(0, TAROT_CARDS.findIndex((card) => card.id === id));
          return TAROT_CARDS[(i + 1) % TAROT_CARDS.length].id;
        });
        setZoomReversed(false);
      } else if (event.key.toLowerCase() === 'r') {
        event.preventDefault();
        setZoomReversed((value) => !value);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [zoomOpen]);

  const list = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return TAROT_CARDS.filter((card) => {
      if (filter === 'fav') {
        if (!favorites.includes(card.id)) return false;
      } else if (filter !== 'all' && card.suit !== filter) {
        return false;
      }
      if (!keyword) return true;
      return (
        card.nameZh.toLowerCase().includes(keyword) ||
        card.nameEn.toLowerCase().includes(keyword) ||
        card.keywords.some((word) => word.toLowerCase().includes(keyword)) ||
        card.suitName.toLowerCase().includes(keyword)
      );
    });
  }, [filter, query, favorites]);

  const selected = TAROT_BY_ID[selectedId] ?? TAROT_CARDS[0];
  const selectedFav = favorites.includes(selected.id);

  return (
    <>
    <Modal className="sheet-modal library-modal" labelledBy="library-title" testId="library-modal" onClose={onClose}>
      <header className="sheet-head">
        <div>
          <p className="eyebrow">TAROT ARCHIVE · 韦特塔罗</p>
          <h2 id="library-title">牌库</h2>
        </div>
        <div className="sheet-head-right">
          <span className="pill">
            <Icon name="cards" />
            共 {TAROT_CARDS.length} 张 · 已收藏 {favorites.length} 张
          </span>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭牌库" data-testid="library-close">
            <Icon name="close" />
          </button>
        </div>
      </header>

      <div className="library-layout">
        <div className="library-main">
          <div className="library-tools">
            <label className="search-box">
              <Icon name="search" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索牌名或关键词，例如：权杖、希望、The Fool"
                aria-label="搜索卡牌"
                data-testid="library-search"
              />
            </label>
            <div className="library-filters" role="group" aria-label="牌库分类">
              {FILTERS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={`chip chip--small ${filter === item.key ? 'is-active' : ''}`}
                  aria-pressed={filter === item.key}
                  onClick={() => setFilter(item.key)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="library-count">
            当前显示 <strong>{list.length}</strong> 张
            {query.trim() && (
              <button type="button" className="text-link" onClick={() => setQuery('')}>
                清除搜索
              </button>
            )}
          </div>

          {list.length === 0 ? (
            <div className="empty-state">
              <Icon name="search" />
              <p>{filter === 'fav' ? '还没有收藏的牌。点开一张牌，把它留在你的牌库里。' : '没有找到匹配的牌，换个关键词试试。'}</p>
            </div>
          ) : (
            <div className="library-grid" data-testid="library-grid">
              {list.map((card) => {
                const fav = favorites.includes(card.id);
                return (
                  <div key={card.id} className={`lib-tile ${selectedId === card.id ? 'is-selected' : ''}`}>
                    <button
                      type="button"
                      className="lib-tile-card"
                      onClick={() => setSelectedId(card.id)}
                      aria-label={`查看${card.nameZh}`}
                      data-testid={`lib-card-${card.id}`}
                    >
                      <div className="lib-tile-art">
                        <TarotCard card={card} faceUp reversed={false} decorative />
                      </div>
                      <span className="lib-tile-name">{card.nameZh}</span>
                    </button>
                    <button
                      type="button"
                      className={`lib-fav ${fav ? 'is-fav' : ''}`}
                      onClick={() => onToggleFavorite(card.id)}
                      aria-label={fav ? `取消收藏${card.nameZh}` : `收藏${card.nameZh}`}
                      aria-pressed={fav}
                    >
                      <Icon name="heart" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <aside className="library-detail" aria-label="卡牌详情">
          <div
            className="library-detail-card"
            role="button"
            tabIndex={0}
            title="点击打开大图欣赏模式"
            onClick={() => {
              setZoomReversed(false);
              setZoomOpen(true);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                setZoomReversed(false);
                setZoomOpen(true);
              }
            }}
            data-testid="library-detail-card"
          >
            <TarotCard card={selected} faceUp reversed={false} decorative />
            <span className="library-detail-zoom-hint">点击看大图</span>
          </div>
          <div className="library-detail-head">
            <div>
              <p className="eyebrow">
                {selected.suitName} · {selected.numeral}
              </p>
              <h3>{selected.nameZh}</h3>
              <p className="library-en">{selected.nameEn}</p>
            </div>
            <button
              type="button"
              className={`btn btn-outline btn-xs fav-btn ${selectedFav ? 'is-fav' : ''}`}
              onClick={() => onToggleFavorite(selected.id)}
              aria-pressed={selectedFav}
            >
              <Icon name="heart" />
              {selectedFav ? '已收藏' : '收藏'}
            </button>
          </div>
          <div className="keyword-row">
            {selected.keywords.map((word) => (
              <span key={word} className="keyword-tag">
                {word}
              </span>
            ))}
          </div>
          <div className="detail-meaning">
            <h4>
              <span className="dot dot--upright" />
              正位牌义
            </h4>
            <p>{selected.upright}</p>
          </div>
          <div className="detail-meaning">
            <h4>
              <span className="dot dot--reversed" />
              逆位牌义
            </h4>
            <p>{selected.reversed}</p>
          </div>
          <p className="source-note">{MEANING_SOURCE}</p>
        </aside>
      </div>
    </Modal>
    {zoomOpen && (
      <div
        className="library-zoom"
        data-testid="library-zoom"
        role="dialog"
        aria-modal="true"
        aria-label={`${selected.nameZh} 大图欣赏`}
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) setZoomOpen(false);
        }}
      >
        <div className="library-zoom-shell">
          <button
            type="button"
            className="library-zoom-close"
            onClick={() => setZoomOpen(false)}
            aria-label="关闭大图欣赏"
            data-testid="library-zoom-close"
          >
            <Icon name="close" />
          </button>
          <div className="library-zoom-stage">
            <button type="button" className="library-zoom-nav library-zoom-nav--prev" onClick={() => stepZoom(-1)} aria-label="上一张牌" data-testid="library-zoom-prev">
              <Icon name="chevronLeft" />
            </button>
            <div className="library-zoom-card-wrap">
              <div
                className={`library-zoom-card ${zoomReversed ? 'is-reversed' : ''}`}
                data-testid="library-zoom-card"
                data-card-id={selected.id}
                data-reversed={zoomReversed ? 'true' : 'false'}
                role="button"
                tabIndex={0}
                title="点击翻转正位 / 逆位"
                onClick={() => setZoomReversed((value) => !value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setZoomReversed((value) => !value);
                  }
                }}
              >
                <TarotCard card={selected} faceUp reversed={zoomReversed} decorative />
              </div>
              <p className="library-zoom-hint">点击卡牌或按 R 翻转正逆位 · ← → 切换牌 · Esc 关闭</p>
            </div>
            <button type="button" className="library-zoom-nav library-zoom-nav--next" onClick={() => stepZoom(1)} aria-label="下一张牌" data-testid="library-zoom-next">
              <Icon name="chevronRight" />
            </button>
          </div>
          <aside className="library-zoom-info">
            <span className="library-zoom-pos">
              {selectedIndex + 1} / {TAROT_CARDS.length}
            </span>
            <p className="eyebrow">
              {selected.suitName} · {selected.numeral}
            </p>
            <h3>{selected.nameZh}</h3>
            <p className="library-en">{selected.nameEn}</p>
            <div className="library-zoom-tools">
              <button
                type="button"
                className={`btn btn-outline btn-sm ${zoomReversed ? 'is-reversed' : ''}`}
                onClick={() => setZoomReversed((value) => !value)}
                data-testid="library-zoom-reverse"
              >
                <Icon name="refresh" />
                {zoomReversed ? '当前：逆位（点击翻回正位）' : '当前：正位（点击看逆位）'}
              </button>
              <button
                type="button"
                className={`btn btn-outline btn-sm fav-btn ${selectedFav ? 'is-fav' : ''}`}
                onClick={() => onToggleFavorite(selected.id)}
                aria-pressed={selectedFav}
              >
                <Icon name="heart" />
                {selectedFav ? '已收藏' : '收藏'}
              </button>
            </div>
            <div className="keyword-row">
              {selected.keywords.map((word) => (
                <span key={word} className="keyword-tag">
                  {word}
                </span>
              ))}
            </div>
            <div className="detail-meaning">
              <h4>
                <span className={`dot ${zoomReversed ? 'dot--reversed' : 'dot--upright'}`} />
                {zoomReversed ? '逆位牌义' : '正位牌义'}
              </h4>
              <p>{zoomReversed ? selected.reversed : selected.upright}</p>
            </div>
            <p className="source-note">{MEANING_SOURCE}</p>
          </aside>
        </div>
      </div>
    )}
    </>
  );
}
