import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Spread, SpreadSlot } from '../data/spreads';
import type { TarotCard } from '../data/tarot';
import { aiGreeting } from '../lib/ai';
import type { ChatMessage, DrawnCard, ReadingSession } from '../types';
import { Icon } from './Art';
import { Mascot } from './Mascot';
import { TarotCard as TarotCardView } from './TarotCard';

interface TrayProps {
  session: ReadingSession;
  spread: Spread;
  selected: { drawn: DrawnCard; card: TarotCard; slot: SpreadSlot; meaning: string } | null;
  thinking: boolean;
  complete: boolean;
  chatMode: 'api' | 'local';
  apiModel: string;
  apiFallback: string | null;
  streamingId: string | null;
  onOpenAI: () => void;
  onCloseAI: () => void;
  onSend: (text: string) => void;
  onStop: () => void;
  onShowAll: () => void;
  onStore: () => void;
}

const COMPLETE_PROMPTS = ['为我整体解读这次牌阵', '这次占卜最关键的是什么？', '我接下来可以怎么做？'];

function AssistantMessage({
  message,
  streaming,
  onCopy,
  copied,
}: {
  message: ChatMessage;
  streaming: boolean;
  onCopy: (text: string) => void;
  copied: boolean;
}) {
  return (
    <div className="chat-msg is-assistant" data-source={message.source ?? 'local'}>
      <span className="chat-avatar" aria-hidden="true">
        <Icon name="spark" />
      </span>
      <div className="chat-msg-main">
        <div className="bubble">
          {message.text || (streaming ? '正在思考…' : '')}
          {streaming && <span className="chat-streaming-cursor" aria-hidden="true" />}
        </div>
        {message.text && (
          <div className="chat-msg-tools">
            <button
              type="button"
              className="chat-copy"
              onClick={() => onCopy(message.text)}
              disabled={streaming}
            >
              <Icon name="copy" />
              {copied ? '已复制' : '复制回答'}
            </button>
            {message.source === 'api' && <span className="chat-source-tag">真实模型</span>}
          </div>
        )}
      </div>
    </div>
  );
}

export function Tray({
  session,
  spread,
  selected,
  thinking,
  complete,
  chatMode,
  apiModel,
  apiFallback,
  streamingId,
  onOpenAI,
  onCloseAI,
  onSend,
  onStop,
  onShowAll,
  onStore,
}: TrayProps) {
  const [input, setInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const chatOpen = session.chatOpen;
  const isStreaming = thinking && streamingId !== null;

  useEffect(() => {
    if (!chatOpen) return;
    const el = bodyRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chatOpen, session.chat.length, thinking, session.chat]);

  useEffect(() => {
    if (chatOpen) {
      const timer = window.setTimeout(() => inputRef.current?.focus(), 260);
      return () => window.clearTimeout(timer);
    }
  }, [chatOpen]);

  const copyText = (id: string, text: string) => {
    const flagCopied = () => {
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((current) => (current === id ? null : current)), 1600);
    };
    const fallbackCopy = () => {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      let ok = false;
      try {
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      }
      document.body.removeChild(area);
      return ok;
    };

    if (navigator.clipboard?.writeText) {
      // 先给出“已复制”反馈，剪贴板写入失败时再回退到传统复制方式。
      flagCopied();
      navigator.clipboard.writeText(text).catch(() => {
        if (!fallbackCopy()) {
          setCopiedId((current) => (current === id ? null : current));
        }
      });
    } else if (fallbackCopy()) {
      flagCopied();
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const text = input.trim();
    if (!text || thinking) return;
    onSend(text);
    setInput('');
  };

  const quickPrompts = complete ? COMPLETE_PROMPTS : session.drawn.length === 0 ? ['我该从哪里开始？'] : [];

  if (chatOpen) {
    const lastMessage = session.chat[session.chat.length - 1];
    const canRegenerate = complete && lastMessage?.role === 'assistant' && !thinking;
    return (
      <section className="tray tray--open" data-testid="tray" aria-label="AI 解牌对话窗口">
        <button type="button" className="tray-grip" onClick={onCloseAI} aria-label="向下收起重置对话窗口">
          <span />
        </button>
        <div className="chat-head">
          <span className="chat-title-icon" aria-hidden="true">
            <Icon name="spark" />
          </span>
          <div className="chat-title-text">
            <div className="chat-title-row">
              <h2>命运解读</h2>
              <span
                className={`demo-badge ${chatMode === 'api' ? 'is-api' : apiFallback ? 'is-fallback' : ''}`}
                data-testid="ai-demo-badge"
              >
                {chatMode === 'api' ? `真实模型 · ${apiModel}` : '本地演示解读'}
              </span>
            </div>
            <p>
              {spread.name} · {session.question.trim() || '等待你的问题'}
            </p>
          </div>
          <div className="chat-head-actions">
            {canRegenerate && (
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                onClick={() => onSend('请重新为我整体解读这次牌阵')}
                title="重新生成整体解读"
              >
                <Icon name="refresh" />
                重新生成
              </button>
            )}
            {complete && (
              <button type="button" className="btn btn-outline btn-xs" onClick={onStore} data-testid="store-btn">
                <Icon name="check" />
                收纳并保存
              </button>
            )}
            <button type="button" className="btn btn-ghost btn-xs" onClick={onCloseAI} data-testid="close-ai-btn">
              <Icon name="arrowDown" />
              收起
            </button>
          </div>
        </div>
        {chatMode === 'api' ? (
          <p className={`chat-disclaimer ${apiFallback ? 'is-error' : 'is-api'}`} data-testid="ai-disclaimer">
            {apiFallback
              ? `上一次真实模型请求没有成功（${apiFallback}），已自动改用本地演示解读；本地回答不是真实 AI 模型的回答。`
              : `回答来自真实大模型接口（${apiModel}）。API 密钥只保存在本次标签页的内存里，不会写入存档或日志；模型也可能出错，请自行判断。`}
          </p>
        ) : (
          <p className="chat-disclaimer" data-testid="ai-disclaimer">
            这里的回答由本地规则根据牌面生成，用来展示对话与流程，并不是真实 AI 模型的回答；接入真实模型后会自动替换为模型解读。
          </p>
        )}

        <div className="chat-body" ref={bodyRef} data-testid="chat-body">
          {session.chat.length === 0 && (
            <div className="chat-empty">
              <div className="chat-empty-mascot">
                <Mascot className="chat-empty-svg" />
              </div>
              <p>{aiGreeting(session)}</p>
            </div>
          )}
          {session.chat.map((message) =>
            message.role === 'user' ? (
              <div key={message.id} className="chat-msg is-user">
                <div className="bubble">{message.text}</div>
              </div>
            ) : (
              <AssistantMessage
                key={message.id}
                message={message}
                streaming={message.id === streamingId}
                onCopy={(text) => copyText(message.id, text)}
                copied={copiedId === message.id}
              />
            ),
          )}
          {thinking && !isStreaming && (
            <div className="chat-msg is-assistant" data-testid="chat-thinking">
              <span className="chat-avatar" aria-hidden="true">
                <Icon name="spark" />
              </span>
              <div className="bubble typing-bubble" aria-label="正在生成解读">
                <span />
                <span />
                <span />
              </div>
            </div>
          )}
        </div>

        {quickPrompts.length > 0 && (
          <div className="chat-quick" aria-label="快捷提问">
            {quickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                className="quick-chip"
                disabled={thinking}
                onClick={() => onSend(prompt)}
              >
                {prompt}
              </button>
            ))}
          </div>
        )}

        <form className="chat-composer" onSubmit={submit}>
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={complete ? '继续追问，例如：这件事我最该留意什么？' : '和引路人聊聊，或先问问下一步怎么做…'}
            maxLength={120}
            data-testid="chat-input"
            aria-label="输入你的追问"
            autoComplete="off"
          />
          {thinking ? (
            <button
              type="button"
              className="btn btn-outline chat-stop"
              onClick={onStop}
              data-testid="chat-stop"
              aria-label="停止生成"
            >
              停止
            </button>
          ) : (
            <button
              type="submit"
              className="btn btn-gold chat-send"
              disabled={!input.trim()}
              data-testid="chat-send"
              aria-label="发送"
            >
              <Icon name="send" />
              <span>发送</span>
            </button>
          )}
        </form>
      </section>
    );
  }

  let title: string;
  let sub: string;
  let positionName: string | null = null;

  if (selected) {
    title = selected.card.nameZh;
    positionName = selected.slot.name;
    sub = `${selected.card.keywords.join(' · ')}｜${selected.meaning}`;
  } else if (complete) {
    title = '牌阵已完整展开';
    sub = '点任意牌面回看牌义，或让 AI 把整幅牌阵的线索织在一起。';
  } else if (session.drawn.length > 0) {
    title = '牌面正在展开';
    sub = '点一张已经翻开的牌，这里会显示它所在的位置与牌义；全部翻开后可以查看完整牌阵。';
  } else if (!session.started) {
    title = '先写下一个问题';
    sub = '点右上角「问卜」，选择主题与牌阵，再开始这一次占卜。';
  } else if (session.phase === 'drawer') {
    title = '抽屉里是这次的牌堆';
    sub = '再点一下抽屉，牌堆会来到桌面中央；点牌堆洗牌后会自动逐张发到牌阵上。';
  } else if (['deckOut', 'shuffling', 'dealing', 'stowing'].includes(session.phase)) {
    title = session.phase === 'deckOut' ? '牌堆在桌面中央等你' : session.phase === 'dealing' ? '牌正在一张张落下' : '牌堆正在归位';
    sub = '看中哪张牌，等发完翻开后再点它看牌义。';
  } else {
    title = '牌桌已经为你铺好';
    sub = '点右侧牌盒 → 抽屉弹出后取出牌堆 → 点牌堆洗牌，牌会自动逐张发到牌阵。';
  }

  const trumps = selected ? (selected.drawn.reversed ? '逆位' : '正位') : null;

  return (
    <section className="tray tray--closed" data-testid="tray" aria-label="当前牌义与解牌入口">
      <div className="tray-strip">
        <div className="tray-preview">
          {selected ? (
            <div className="tray-mini" aria-hidden="true">
              <TarotCardView
                card={selected.card}
                faceUp
                reversed={selected.drawn.reversed}
                decorative
              />
            </div>
          ) : (
            <div className="tray-emblem" aria-hidden="true">
              <Icon name={complete ? 'star' : session.drawn.length > 0 ? 'cards' : 'hand'} />
            </div>
          )}
          <div className="tray-text">
            <div className="tray-title-row">
              <h2>{title}</h2>
              {positionName && <span className="tray-pos">{positionName}</span>}
              {trumps && (
                <span className={`orient-badge ${selected?.drawn.reversed ? 'is-reversed' : 'is-upright'}`}>
                  {trumps}
                </span>
              )}
            </div>
            <p className="tray-sub">{sub}</p>
          </div>
        </div>
        <div className="tray-actions">
          {complete && (
            <button type="button" className="btn btn-outline btn-sm" onClick={onShowAll} data-testid="show-all-btn">
              <Icon name="cards" />
              全部牌意
            </button>
          )}
          {complete && (
            <button type="button" className="btn btn-outline btn-sm" onClick={onStore} data-testid="store-btn">
              <Icon name="check" />
              收纳并保存
            </button>
          )}
          <button type="button" className="btn btn-gold btn-sm" onClick={onOpenAI} data-testid="open-ai-btn">
            <Icon name="spark" />
            <span>{complete ? (session.chat.length > 0 ? '继续解牌' : 'AI 解牌') : 'AI 解牌'}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
