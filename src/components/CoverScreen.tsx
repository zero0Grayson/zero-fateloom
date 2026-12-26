import type { CSSProperties } from 'react';
import { COVER_LAYOUT } from '../data/landingLayout';
import { Icon } from './Art';
import { CoverScene } from './CoverScene';
import { DecorArt } from './DecorArt';
import { Mascot } from './Mascot';

interface CoverScreenProps {
  motion: boolean;
  hasResume: boolean;
  resumeLabel: string;
  resumeQuestion: string;
  onStart: () => void;
  onResume: () => void;
  onOpenSettings: () => void;
}

function boxStyle(
  box: { x: number; y: number; w: number; h: number; z?: number; opacity?: number; rot?: number },
  extra?: CSSProperties,
): CSSProperties {
  return {
    left: `${box.x}%`,
    top: `${box.y}%`,
    width: `${box.w}%`,
    height: `${box.h}%`,
    zIndex: box.z,
    opacity: box.opacity,
    transform: `translate(-50%, -50%) rotate(${box.rot ?? 0}deg)`,
    ...extra,
  };
}

export function CoverScreen({
  motion,
  hasResume,
  resumeLabel,
  resumeQuestion,
  onStart,
  onResume,
  onOpenSettings,
}: CoverScreenProps) {
  return (
    <main className="cover" data-testid="cover">
      <CoverScene motion={motion} />
      <div className="cover-grain" aria-hidden="true" />

      {/* 方案 A · 封面装饰（坐标来自「方案 A · 示意图参考初稿」） */}
      <div className="cover-decor-layer" aria-hidden="true">
        {COVER_LAYOUT.decor.map((item) => (
          <div
            key={item.id}
            className={`cover-decor cover-decor--${item.variant}`}
            data-cover-decor={item.id}
            style={boxStyle(item)}
          >
            <DecorArt assetId={item.variant} className="cover-decor-art" />
          </div>
        ))}
      </div>

      <div
        className="cover-mascot"
        data-testid="cover-mascot"
        data-cover-el="cv-mascot"
        aria-hidden="true"
        style={boxStyle(COVER_LAYOUT.mascot)}
      >
        <Mascot className="cover-mascot-svg" />
      </div>

      <section className="cover-copy" aria-labelledby="cover-title">
        <div
          className="cover-title-block"
          data-cover-el="cv-title"
          style={boxStyle(COVER_LAYOUT.title)}
        >
          <h1 className="cover-title" id="cover-title">
            <span className="cover-title-zero">zero</span>
            <span className="cover-title-dot" aria-hidden="true">
              ·
            </span>
            <span className="cover-title-cn">命运织机</span>
          </h1>
          <p className="cover-en">ZERO · FATELOOM</p>
        </div>

        <p
          className="cover-tagline"
          data-cover-el="cv-tagline"
          style={boxStyle(COVER_LAYOUT.tagline)}
        >
          编织命运，向命运织机询问你的问题，获得答案。
        </p>

        <div
          className="cover-actions"
          data-cover-el="cv-start"
          style={boxStyle(COVER_LAYOUT.start)}
        >
          <button type="button" className="fate-button" onClick={onStart} data-testid="cover-start">
            <span className="fate-button-orn" aria-hidden="true">
              ✦
            </span>
            <span className="fate-button-label">开启命运织机</span>
            <Icon name="chevronRight" className="fate-button-arrow" />
          </button>

          {hasResume && (
            <button type="button" className="cover-resume" onClick={onResume} data-testid="cover-resume">
              <span className="cover-resume-icon" aria-hidden="true">
                <Icon name="history" />
              </span>
              <span className="cover-resume-text">
                <strong>继续上次的占卜</strong>
                <small>
                  {resumeLabel}
                  {resumeQuestion ? ` · ${resumeQuestion}` : ''}
                </small>
              </span>
              <Icon name="chevronRight" className="cover-resume-arrow" />
            </button>
          )}
        </div>
      </section>

      <div className="cover-foot">
        <span className="cover-foot-meta">电脑横版 · 韦特塔罗 78 张 · 未配置密钥时 AI 为本地演示</span>
        <button type="button" className="cover-settings-link" onClick={onOpenSettings} data-testid="cover-settings">
          <Icon name="gear" />
          设置与说明
        </button>
      </div>
    </main>
  );
}
