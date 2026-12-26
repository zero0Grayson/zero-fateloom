import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { SCENE_LAYOUTS, sceneCssVars } from './data/landingLayout';
import { SAVED_SPREAD_LAYOUTS } from './data/savedSpreadLayouts';
import { SPREAD_BY_ID, type Theme } from './data/spreads';
import { resolveSpread } from './lib/customSpreads';
import { TAROT_BY_ID } from './data/tarot';
import { composeLocalReading } from './lib/ai';
import {
  playDealSound,
  playSound,
  preloadSounds,
  setMusicEnabled,
  setSoundEnabled,
  startBackgroundMusic,
} from './lib/audio';
import {
  AiApiError,
  buildReadingMessages,
  chatCompletion,
  clearApiKey as clearStoredApiKey,
  describeAiError,
  fetchModels,
  loadAiConfig,
  loadApiKey,
  normalizeAiConfig,
  saveAiConfig,
  saveApiKey,
  validateAiConfig,
  type AiApiConfig,
  type AiModelOption,
} from './lib/aiApi';
import { buildRecord, createSession, isAllFlipped, shuffleSession, uid } from './lib/ritual';
import { computeSpreadGeometry } from './lib/layout';
import {
  activeScheme,
  loadActiveSession,
  loadFavorites,
  loadHistory,
  loadLayouts,
  loadSettings,
  saveActiveSession,
  saveFavorites,
  saveHistory,
  saveLayouts,
  saveSettings,
} from './lib/storage';
import type {
  AppSettings,
  CardFlight,
  ChatMessage,
  DrawnCard,
  LayoutStore,
  ReadingRecord,
  ReadingSession,
} from './types';
import { Icon } from './components/Art';
import { CardBox } from './components/CardBox';
import { CoverScreen } from './components/CoverScreen';
import { DECOR_BY_ID, DecorArt } from './components/DecorArt';
import { DecksModal } from './components/DecksModal';
import { Editor } from './components/Editor';
import { HistoryModal } from './components/HistoryModal';
import { LibraryModal } from './components/LibraryModal';
import { Mascot } from './components/Mascot';
import { MeaningModal } from './components/MeaningModal';
import { PreparationModal } from './components/PreparationModal';
import { SettingsModal } from './components/SettingsModal';
import { SpreadStage } from './components/SpreadStage';
import { TableDeck } from './components/TableDeck';
import { TableScene } from './components/TableScene';
import { Tray } from './components/Tray';

type ModalKind = 'library' | 'history' | 'meanings' | 'settings' | 'decks' | null;

const TOTAL_DECK = 78;
const SHUFFLE_MS = 1500;
const DEAL_FIRST_MS = 240;
const DEAL_INTERVAL = 340;
const DEAL_TAIL_MS = 560;
const STOW_MS = 900;
const RETURN_MS = 850;
const THINK_MS = 1150;

/** 已经落子 / 已开盒之后锁定问题与牌阵；确认准备但还没开盒时仍可回来修改。 */
function isLockedSession(session: ReadingSession): boolean {
  if (!session.started) return false;
  return !(
    session.phase === 'closed' &&
    session.deckOrder.length === 0 &&
    session.drawn.length === 0 &&
    session.shuffleCount === 0 &&
    session.chat.length === 0
  );
}

function guideTip(phase: ReadingSession['phase'], started: boolean, drawnCount: number, count: number, flippedCount: number): string {
  switch (phase) {
    case 'closed':
      return started
        ? '问题已经收好。点右侧的牌盒，抽屉里藏着这次的牌堆。'
        : '先点右上角「问卜」，写下你想问的事，我会陪你慢慢看。';
    case 'drawer':
      return '抽屉弹出来了，里面是一叠牌背朝上的牌。再点一下抽屉，把牌堆请到桌面中央。';
    case 'deckOut':
      return '牌堆到桌面中央了。点它一下开始洗牌，洗好后会自动逐张发到牌阵。';
    case 'shuffling':
      return '听，牌正在织机里交错……牌序是真的在改变。';
    case 'dealing':
      return `已经落下 ${drawnCount} / ${count} 张。牌堆在左下角，发完就会自己回盒。`;
    case 'stowing':
      return '牌都发完了，牌堆正回到牌盒里。收好后就可以逐张翻开。';
    case 'flip':
      return `牌盒收好了。点牌背翻开它们（已翻开 ${flippedCount} / ${count}）。`;
    case 'complete':
      return '牌阵已经完整。点任意一张牌看牌义，或让 AI 为你梳理这一次的线索。';
    case 'returning':
      return '把这次占卜收进历史里……';
    default:
      return '';
  }
}

function boxHint(phase: ReadingSession['phase'], started: boolean): string {
  switch (phase) {
    case 'closed':
      return started ? '点击牌盒 · 弹出抽屉' : '先点「问卜」填写';
    case 'drawer':
      return '点击抽屉 · 取出牌堆';
    case 'deckOut':
      return '点牌堆洗牌';
    case 'shuffling':
      return '洗牌中…';
    case 'dealing':
      return '发牌中…';
    case 'stowing':
      return '牌堆回盒中…';
    case 'flip':
      return '点牌背翻开';
    case 'complete':
      return '牌阵已完整';
    case 'returning':
      return '正在收纳…';
    default:
      return '';
  }
}

export default function App() {
  const [screen, setScreen] = useState<'cover' | 'table'>('cover');
  const [session, setSession] = useState<ReadingSession>(() => createSession());
  const [resumeSession, setResumeSession] = useState<ReadingSession | null>(() => loadActiveSession());
  const [prepOpen, setPrepOpen] = useState(false);
  const [modal, setModal] = useState<ModalKind>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(() => loadFavorites());
  const [history, setHistory] = useState<ReadingRecord[]>(() => loadHistory());
  const [layouts, setLayouts] = useState<LayoutStore>(() => loadLayouts());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [flights, setFlights] = useState<Record<number, CardFlight>>({});
  const [thinking, setThinking] = useState(false);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const [aiConfig, setAiConfig] = useState<AiApiConfig>(() => loadAiConfig());
  const [apiKey, setApiKey] = useState<string>(() => loadApiKey());
  const [apiFallback, setApiFallback] = useState<string | null>(null);
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));

  const sessionRef = useRef(session);
  const historyRef = useRef(history);
  const flowTimersRef = useRef<number[]>([]);
  const thinkTimerRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const toastIdRef = useRef(0);
  const storingRef = useRef(false);

  const apiConfigured = Boolean(apiKey.trim()) && validateAiConfig(aiConfig) === null;

  useEffect(() => {
    sessionRef.current = session;
    if (screen === 'table') saveActiveSession(session);
  }, [screen, session]);

  useEffect(() => {
    historyRef.current = history;
  }, [history]);

  useEffect(() => {
    setSoundEnabled(settings.sound);
  }, [settings.sound]);

  useEffect(() => {
    setMusicEnabled(settings.music);
    const onFirstGesture = () => {
      preloadSounds();
      startBackgroundMusic();
    };
    window.addEventListener('pointerdown', onFirstGesture);
    return () => window.removeEventListener('pointerdown', onFirstGesture);
  }, [settings.music]);

  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const updateSession = useCallback((updater: (prev: ReadingSession) => ReadingSession) => {
    const next = updater(sessionRef.current);
    if (next === sessionRef.current) return next;
    sessionRef.current = next;
    setSession(next);
    return next;
  }, []);

  const clearFlowTimers = useCallback(() => {
    flowTimersRef.current.forEach((id) => window.clearTimeout(id));
    flowTimersRef.current = [];
  }, []);

  const scheduleFlow = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      flowTimersRef.current = flowTimersRef.current.filter((item) => item !== id);
      fn();
    }, ms);
    flowTimersRef.current.push(id);
  }, []);

  const clearThinkTimer = useCallback(() => {
    if (thinkTimerRef.current !== null) {
      window.clearTimeout(thinkTimerRef.current);
      thinkTimerRef.current = null;
    }
  }, []);

  useEffect(
    () => () => {
      flowTimersRef.current.forEach((id) => window.clearTimeout(id));
      flowTimersRef.current = [];
      if (thinkTimerRef.current !== null) window.clearTimeout(thinkTimerRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      abortRef.current?.abort();
    },
    [],
  );

  const showToast = useCallback((text: string) => {
    toastIdRef.current += 1;
    setToast({ id: toastIdRef.current, text });
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3400);
  }, []);

  const spread = resolveSpread(session.spreadId) ?? SPREAD_BY_ID.three;
  const sceneKey = session.chatOpen ? 'ai' : 'table';
  const savedSpreadLayout = SAVED_SPREAD_LAYOUTS[sceneKey][spread.id];
  const scheme = activeScheme(layouts);
  const dealCardWidth = useMemo(() => {
    const sceneLayout = SCENE_LAYOUTS[sceneKey];
    const stageW = (viewport.w * sceneLayout.spread.w) / 100;
    const stageH = (viewport.h * sceneLayout.spread.h) / 100;
    if (savedSpreadLayout && savedSpreadLayout.length === spread.slots.length) {
      const widths = savedSpreadLayout.map((item) => item.sw * stageW).sort((a, b) => a - b);
      return Math.max(48, Math.round(widths[Math.floor(widths.length / 2)] ?? 120));
    }
    const geo = computeSpreadGeometry(spread, Math.max(1, stageW), Math.max(1, stageH), {
      padX: stageW < 720 ? 10 : 20,
      padY: stageH < 440 ? 24 : 34,
      maxCardW: 204,
      minCardW: 28,
    });
    return Math.max(48, Math.round(geo.cardW));
  }, [savedSpreadLayout, sceneKey, spread, viewport]);
  const drawnCount = session.drawn.length;
  const flippedCount = session.drawn.filter((card) => card.flipped).length;
  const remaining = session.deckOrder.length > 0 ? Math.max(0, TOTAL_DECK - drawnCount) : TOTAL_DECK;
  const complete = session.phase === 'complete' && isAllFlipped(session);
  const interactive = session.phase === 'flip' || session.phase === 'complete';
  const locked = isLockedSession(session);

  const selectedDrawn: DrawnCard | null =
    session.selectedSlot !== null
      ? session.drawn.find((card) => card.slotIndex === session.selectedSlot && card.flipped) ?? null
      : null;
  const selectedSlot = selectedDrawn ? spread.slots[selectedDrawn.slotIndex] : null;
  const selectedInfo =
    selectedDrawn && selectedSlot
      ? {
          drawn: selectedDrawn,
          card: TAROT_BY_ID[selectedDrawn.cardId],
          slot: selectedSlot,
          meaning: selectedDrawn.reversed
            ? TAROT_BY_ID[selectedDrawn.cardId].reversed
            : TAROT_BY_ID[selectedDrawn.cardId].upright,
        }
      : null;

  const resumeSpread = resumeSession ? resolveSpread(resumeSession.spreadId) : null;
  const resumeLabel =
    resumeSession && resumeSpread
      ? `${resumeSpread.name} · 已翻开 ${resumeSession.drawn.filter((card) => card.flipped).length}/${resumeSpread.count} 张`
      : '';
  const resumeQuestion = resumeSession?.question.trim() ?? '';

  const resetRuntime = () => {
    clearFlowTimers();
    clearThinkTimer();
    abortRef.current?.abort();
    abortRef.current = null;
    setStreamingId(null);
    storingRef.current = false;
    setThinking(false);
    setFlights({});
  };

  // ---------- 封面 / 空牌桌 ----------
  const startFromCover = () => {
    if (resumeSession) {
      if (!window.confirm('还有一局尚未完成的占卜。要放弃它，开始新的一次吗？')) return;
    }
    resetRuntime();
    setResumeSession(null);
    setPrepOpen(false);
    setSession(createSession());
    setScreen('table');
    showToast('牌桌已经铺好。点右上角「问卜」，写下此刻最想问的事。');
  };

  const resumeFromCover = () => {
    if (!resumeSession) return;
    resetRuntime();
    setSession(resumeSession);
    setScreen('table');
    setPrepOpen(false);
  };

  // ---------- 占卜准备（右上「问卜」 / 没填写就点牌盒的兜底） ----------
  const openPrep = () => {
    if (sessionRef.current.phase === 'returning') return;
    setPrepOpen(true);
  };

  const confirmPrep = (data: { question: string; theme: Theme; spreadId: string }) => {
    const prev = sessionRef.current;
    if (isLockedSession(prev)) {
      setPrepOpen(false);
      return;
    }
    resetRuntime();
    const preparingEditable =
      prev.started &&
      prev.phase === 'closed' &&
      prev.deckOrder.length === 0 &&
      prev.drawn.length === 0 &&
      prev.shuffleCount === 0 &&
      prev.chat.length === 0;
    if (preparingEditable) {
      updateSession((p) => ({
        ...p,
        question: data.question,
        theme: data.theme,
        spreadId: data.spreadId,
      }));
    } else {
      updateSession((p) => ({
        ...p,
        question: data.question,
        theme: data.theme,
        spreadId: data.spreadId,
        started: true,
        startedAt: Date.now(),
        deckOrder: [],
        orientations: [],
        drawn: [],
        phase: 'closed',
        shuffled: false,
        cutDone: false,
        shuffleCount: 0,
        cutCount: 0,
        selectedSlot: null,
        chat: [],
        chatOpen: false,
        composeVariant: 0,
      }));
    }
    setPrepOpen(false);
    playSound('confirm');
    showToast('问题与牌阵已经铺在桌上。点右侧牌盒，抽屉里就是这次的牌堆。');
  };

  const abandonReading = () => {
    if (!window.confirm('确定放弃本次占卜吗？已经抽出的牌与对话不会被保存。')) return;
    resetRuntime();
    setSession(createSession());
    setPrepOpen(false);
    showToast('已放弃上一次占卜。点右上角「问卜」可以重新准备。');
  };

  // ---------- 牌盒 → 抽屉 → 牌堆 → 洗牌 → 自动发牌 → 回盒 ----------
  const openBox = () => {
    const prev = sessionRef.current;
    if (prev.phase !== 'closed') return;
    if (!prev.started) {
      setPrepOpen(true);
      showToast('先点「问卜」写下问题、选好牌阵，再打开牌盒。');
      return;
    }
    clearThinkTimer();
    setThinking(false);
    updateSession((p) => (p.phase === 'closed' && p.started ? { ...p, phase: 'drawer' } : p));
    playSound('openBox');
    showToast('抽屉里是一叠牌背朝上的牌。再点一下抽屉，把牌堆取出来。');
  };

  const takeOutDeck = () => {
    if (sessionRef.current.phase !== 'drawer') return;
    updateSession((p) => (p.phase === 'drawer' ? { ...p, phase: 'deckOut' } : p));
    playSound('takeDeck');
    showToast('牌堆到桌面中央了。再点一下牌堆开始洗牌，洗好后会自动发牌。');
  };

  const flightFor = (slotIndex: number): CardFlight | undefined => {
    const deckEl = document.querySelector('[data-testid="deck-stack"]');
    const targetEl = document.querySelector(`[data-slot-center="${slotIndex}"]`);
    if (!deckEl || !targetEl) return undefined;
    const d = deckEl.getBoundingClientRect();
    const t = targetEl.getBoundingClientRect();
    return {
      dx: Math.round(d.left + d.width / 2 - t.left),
      dy: Math.round(d.top + d.height / 2 - t.top),
      rot: -12 + ((slotIndex * 37) % 25),
      scale: 0.74,
    };
  };

  const dealCardAt = (index: number) => {
    const prev = sessionRef.current;
    if (prev.phase !== 'dealing') return;
    const spreadNow = resolveSpread(prev.spreadId);
    if (!spreadNow || index >= spreadNow.count) return;
    if (prev.drawn.length !== index) return;
    const cardId = prev.deckOrder[index];
    if (!cardId) return;
    const flight = flightFor(index);
    if (flight) setFlights((current) => ({ ...current, [index]: flight }));
    playDealSound();
    updateSession((p) => {
      if (p.phase !== 'dealing' || p.drawn.length !== index) return p;
      return {
        ...p,
        drawn: [
          ...p.drawn,
          {
            cardId,
            reversed: p.orientations[index] ?? false,
            flipped: false,
            slotIndex: index,
          },
        ],
      };
    });
  };

  const finishDeal = () => {
    if (sessionRef.current.phase !== 'dealing') return;
    updateSession((p) => (p.phase === 'dealing' ? { ...p, phase: 'stowing' } : p));
    scheduleFlow(() => {
      if (sessionRef.current.phase !== 'stowing') return;
      updateSession((p) => (p.phase === 'stowing' ? { ...p, phase: 'flip' } : p));
      showToast('牌都到齐、牌盒也收好了。点牌背，逐张翻开它们。');
    }, STOW_MS);
  };

  const beginDeal = () => {
    const prev = sessionRef.current;
    if (prev.phase !== 'shuffling') return;
    const spreadNow = resolveSpread(prev.spreadId);
    if (!spreadNow || prev.deckOrder.length !== TOTAL_DECK) return;
    updateSession((p) => (p.phase === 'shuffling' ? { ...p, phase: 'dealing', drawn: [], selectedSlot: null } : p));
    for (let i = 0; i < spreadNow.count; i += 1) {
      scheduleFlow(() => dealCardAt(i), DEAL_FIRST_MS + i * DEAL_INTERVAL);
    }
    scheduleFlow(
      () => finishDeal(),
      DEAL_FIRST_MS + Math.max(0, spreadNow.count - 1) * DEAL_INTERVAL + DEAL_TAIL_MS,
    );
  };

  const shuffleAndDeal = () => {
    const prev = sessionRef.current;
    if (prev.phase !== 'deckOut' || prev.drawn.length > 0) return;
    resetRuntime();
    const shuffled = shuffleSession(prev);
    // 先在数据层确定真实牌序，再播放动画；动画只是把这份真实牌序逐张发到牌位。
    updateSession(() => ({
      ...shuffled,
      phase: 'shuffling',
      selectedSlot: null,
      chatOpen: false,
    }));
    const shuffleAudio = playSound('shuffle');
    const shuffleDurationMs =
      shuffleAudio && Number.isFinite(shuffleAudio.duration) && shuffleAudio.duration > 0
        ? shuffleAudio.duration * 1000
        : 3060;
    // 洗牌音效放完后再安静停约 1 秒，然后才自动开始发牌，避免音效和发牌声叠在一起。
    scheduleFlow(() => beginDeal(), shuffleAudio ? Math.round(shuffleDurationMs + 1030) : SHUFFLE_MS);
  };

  // ---------- 翻牌 / 看牌义 ----------
  const handleSlotClick = (slotIndex: number) => {
    const current = sessionRef.current;
    if (!(current.phase === 'flip' || current.phase === 'complete')) {
      return;
    }
    const target = current.drawn.find((card) => card.slotIndex === slotIndex);
    if (!target) return;

    if (!target.flipped) {
      const unflippedBefore = current.drawn.filter((card) => !card.flipped).length;
      playSound('flip');
      updateSession((prev) => {
        const card = prev.drawn.find((item) => item.slotIndex === slotIndex);
        if (!card || card.flipped) return prev;
        const newDrawn = prev.drawn.map((item) =>
          item.slotIndex === slotIndex ? { ...item, flipped: true } : item,
        );
        const allFlippedNow = newDrawn.every((item) => item.flipped) && newDrawn.length === (resolveSpread(prev.spreadId)?.count ?? 0);
        return {
          ...prev,
          drawn: newDrawn,
          selectedSlot: slotIndex,
          phase: allFlippedNow ? 'complete' : 'flip',
        };
      });
      if (unflippedBefore === 1) {
        window.setTimeout(() => {
          playSound('complete');
          showToast('牌阵已完整展开。点「全部牌意」逐张回看，或让 AI 为你梳理线索。');
        }, 650);
      }
    } else {
      updateSession((prev) => ({ ...prev, selectedSlot: slotIndex, chatOpen: false }));
    }
  };

  // ---------- 一键翻牌（发完牌后左上角按钮） ----------
  const flipAllCards = () => {
    const current = sessionRef.current;
    if (current.phase !== 'flip' || current.drawn.length === 0 || current.drawn.every((card) => card.flipped)) return;
    playSound('flip');
    updateSession((prev) => {
      if (prev.phase !== 'flip' || prev.drawn.length === 0) return prev;
      const nextDrawn = prev.drawn.map((card) => ({ ...card, flipped: true }));
      return {
        ...prev,
        drawn: nextDrawn,
        selectedSlot: prev.selectedSlot ?? nextDrawn[0]?.slotIndex ?? null,
        phase: 'complete',
      };
    });
    window.setTimeout(() => {
      playSound('complete');
      showToast('牌阵已完整展开。点「全部牌意」逐张回看，或让 AI 为你梳理线索。');
    }, 650);
  };

  // ---------- 收纳保存 ----------
  const storeReading = () => {
    if (sessionRef.current.phase !== 'complete' || storingRef.current) return;
    storingRef.current = true;
    playSound('save');
    clearThinkTimer();
    abortRef.current?.abort();
    abortRef.current = null;
    setStreamingId(null);
    setThinking(false);
    updateSession((prev) => (prev.phase === 'complete' ? { ...prev, phase: 'returning', chatOpen: false } : prev));
    scheduleFlow(() => {
      const current = sessionRef.current;
      if (current.phase !== 'returning') {
        storingRef.current = false;
        return;
      }
      const record = buildRecord({ ...current, phase: 'complete' }, Date.now());
      const nextHistory = [record, ...historyRef.current];
      const ok = saveHistory(nextHistory);
      setHistory(nextHistory);
      saveActiveSession(null);
      setFlights({});
      storingRef.current = false;
      const fresh = createSession();
      sessionRef.current = fresh;
      setSession(fresh);
      showToast(
        ok
          ? '这次占卜已收入历史记录。点「问卜」可以开始新的一次占卜。'
          : '本地存储空间不足：记录只在本次打开期间保留，建议清理空间后再试。',
      );
    }, RETURN_MS);
  };

  // ---------- AI 对话（未配置密钥：本地演示解读；已配置：真实模型 API） ----------
  const openAI = () => {
    if (sessionRef.current.phase === 'returning') return;
    updateSession((prev) => ({ ...prev, chatOpen: true }));
  };

  const closeAI = () => {
    updateSession((prev) => ({ ...prev, chatOpen: false }));
  };

  const appendAssistant = (text: string, source: ChatMessage['source']) => {
    updateSession((prev) => ({
      ...prev,
      chat: [
        ...prev.chat,
        { id: uid('msg'), role: 'assistant', text, time: Date.now(), source },
      ],
    }));
  };

  const stopGeneration = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
      return;
    }
    if (thinkTimerRef.current !== null) {
      clearThinkTimer();
      setThinking(false);
      appendAssistant('已停止生成。', 'local');
    }
  };

  const sendMessage = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || thinking) return;
    if (sessionRef.current.phase === 'returning') return;

    const userMessage: ChatMessage = {
      id: uid('msg'),
      role: 'user',
      text: trimmed,
      time: Date.now(),
    };
    const base = sessionRef.current;
    const sessionWithUser: ReadingSession = {
      ...base,
      chat: [...base.chat, userMessage],
      composeVariant: base.composeVariant + 1,
    };
    updateSession((prev) => ({
      ...prev,
      chat: [...prev.chat, userMessage],
      composeVariant: prev.composeVariant + 1,
    }));
    setApiFallback(null);
    setThinking(true);
    clearThinkTimer();

    if (apiConfigured) {
      const placeholderId = uid('msg');
      const controller = new AbortController();
      abortRef.current = controller;
      setStreamingId(placeholderId);
      const placeholder: ChatMessage = {
        id: placeholderId,
        role: 'assistant',
        text: '',
        time: Date.now(),
        source: 'api',
      };
      updateSession((prev) => ({ ...prev, chat: [...prev.chat, placeholder] }));
      const messages = buildReadingMessages(sessionWithUser);
      const config = aiConfig;
      const key = apiKey;

      const fallbackToLocal = (reason: string) => {
        const localText = composeLocalReading(sessionWithUser, trimmed);
        const note = `\n\n——\n说明：真实模型这次没有成功（${reason}），上面这段已自动改用本地演示解读，不是真实 AI 模型的回答。`;
        updateSession((prev) => {
          const withoutPlaceholder = prev.chat.filter((msg) => msg.id !== placeholderId);
          return {
            ...prev,
            chat: [
              ...withoutPlaceholder,
              {
                id: uid('msg'),
                role: 'assistant',
                text: `${localText}${note}`,
                time: Date.now(),
                source: 'local',
              },
            ],
          };
        });
        setApiFallback(reason);
      };

      void (async () => {
        try {
          const result = await chatCompletion({
            config,
            apiKey: key,
            messages,
            signal: controller.signal,
            onDelta: (chunk) => {
              updateSession((prev) => ({
                ...prev,
                chat: prev.chat.map((msg) =>
                  msg.id === placeholderId ? { ...msg, text: `${msg.text}${chunk}` } : msg,
                ),
              }));
            },
          });
          const finalText = (result.text || '').trim();
          if (!finalText) {
            fallbackToLocal('模型返回了空内容');
          } else {
            updateSession((prev) => ({
              ...prev,
              chat: prev.chat.map((msg) =>
                msg.id === placeholderId ? { ...msg, text: finalText, source: 'api' } : msg,
              ),
            }));
            setApiFallback(null);
          }
        } catch (error) {
          const cancelled = error instanceof AiApiError && error.code === 'cancelled';
          if (cancelled) {
            updateSession((prev) => {
              const target = prev.chat.find((msg) => msg.id === placeholderId);
              if (target && target.text.trim()) return prev;
              return { ...prev, chat: prev.chat.filter((msg) => msg.id !== placeholderId) };
            });
            showToast('已停止生成。');
          } else {
            fallbackToLocal(describeAiError(error));
            showToast('真实模型请求没有成功，已自动改用本地演示解读。');
          }
        } finally {
          if (abortRef.current === controller) abortRef.current = null;
          setStreamingId(null);
          setThinking(false);
        }
      })();
      return;
    }

    thinkTimerRef.current = window.setTimeout(() => {
      thinkTimerRef.current = null;
      updateSession((prev) => {
        const replyText = composeLocalReading(prev, trimmed);
        const reply: ChatMessage = {
          id: uid('msg'),
          role: 'assistant',
          text: replyText,
          time: Date.now(),
          source: 'local',
        };
        return { ...prev, chat: [...prev.chat, reply] };
      });
      setThinking(false);
    }, THINK_MS);
  };

  // ---------- API 设置（配置进 localStorage，密钥只进 sessionStorage / 内存） ----------
  const saveApiSettings = (
    nextConfig: AiApiConfig,
    nextKey: string,
    clearKey: boolean,
  ): { ok: boolean; error?: string } => {
    const config = normalizeAiConfig(nextConfig);
    const configError = validateAiConfig(config);
    if (configError) return { ok: false, error: configError };
    const typed = String(nextKey ?? '').trim();
    const key = clearKey ? '' : typed || apiKey;
    const stored = saveAiConfig(config);
    saveApiKey(key);
    setAiConfig(config);
    setApiKey(key);
    setApiFallback(null);
    if (!stored) {
      return { ok: false, error: '浏览器拒绝写入本地存储：设置只在本次打开期间生效。' };
    }
    return { ok: true };
  };

  const clearApiKeySetting = () => {
    clearStoredApiKey();
    setApiKey('');
    setApiFallback(null);
  };

  const testApiConnection = async (
    nextConfig: AiApiConfig,
    typedKey: string,
  ): Promise<AiModelOption[]> => {
    const config = normalizeAiConfig(nextConfig);
    const configError = validateAiConfig(config);
    if (configError) throw new AiApiError('invalid_config', configError);
    const key = String(typedKey ?? '').trim() || apiKey;
    if (!key.trim()) throw new AiApiError('missing_secret', '请先填写 API 密钥，再测试连接。');
    return fetchModels({ config, apiKey: key });
  };

  // ---------- 设置 / 收藏 / 历史 / 桌面方案 ----------
  const toggleMotion = () => {
    setSettings((prev) => {
      const next = { ...prev, motion: !prev.motion };
      saveSettings(next);
      return next;
    });
  };

  const toggleSound = () => {
    const next = { ...settings, sound: !settings.sound };
    setSettings(next);
    saveSettings(next);
    if (next.sound) {
      setSoundEnabled(true);
      playSound('click');
    } else {
      playSound('click');
      setSoundEnabled(false);
    }
    showToast(next.sound ? '操作音效已开启：开抽屉、洗牌、发牌、翻牌和收纳都有声音。' : '操作音效已关闭，所有操作仍可正常使用。');
  };

  const toggleMusic = () => {
    const next = { ...settings, music: !settings.music };
    setSettings(next);
    saveSettings(next);
    setMusicEnabled(next.music);
    if (next.music) startBackgroundMusic();
    showToast(next.music ? '塔罗氛围背景音乐已开启，循环播放。' : '背景音乐已关闭。');
  };

  const toggleFavorite = (cardId: string) => {
    setFavorites((prev) => {
      const next = prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId];
      saveFavorites(next);
      return next;
    });
  };

  const updateRecord = (id: string, patch: Partial<ReadingRecord>) => {
    setHistory((prev) => {
      const next = prev.map((record) => (record.id === id ? { ...record, ...patch } : record));
      saveHistory(next);
      return next;
    });
  };

  const deleteRecord = (id: string) => {
    setHistory((prev) => {
      const next = prev.filter((record) => record.id !== id);
      saveHistory(next);
      return next;
    });
    showToast('已删除这条占卜记录。');
  };

  const saveLayoutStore = (next: LayoutStore): boolean => {
    const ok = saveLayouts(next);
    if (ok) setLayouts(next);
    return ok;
  };

  const askAIFromMeanings = () => {
    setModal(null);
    openAI();
  };

  const decorationsSorted = [...scheme.decorations]
    .filter((item) => item.visible)
    .sort((a, b) => a.zIndex - b.zIndex);

  const spreadCount = spread.count;
  const tip = guideTip(session.phase, session.started, drawnCount, spreadCount, flippedCount);
  const hint = boxHint(session.phase, session.started);
  const showTray = screen === 'table';

  return (
    <div
      className={`app ${screen === 'cover' ? 'is-cover' : 'is-table'}`}
      data-motion={settings.motion ? 'on' : 'off'}
    >
      {screen === 'cover' && (
        <CoverScreen
          motion={settings.motion}
          hasResume={Boolean(resumeSession)}
          resumeLabel={resumeLabel}
          resumeQuestion={resumeQuestion}
          onStart={startFromCover}
          onResume={resumeFromCover}
          onOpenSettings={() => setModal('settings')}
        />
      )}

      {screen === 'table' && (
        <div
          className={`table-screen ${session.chatOpen ? 'is-ai-open' : ''}`}
          data-testid="table-screen"
          style={sceneCssVars(session.chatOpen ? SCENE_LAYOUTS.ai : SCENE_LAYOUTS.table) as CSSProperties}
        >
          <div className="table-bg" aria-hidden="true">
            <TableScene background={scheme.background} motion={settings.motion} />
          </div>

          <div className="table-deco-layer" aria-hidden="true">
            {decorationsSorted.map((instance) => {
              const custom = layouts.customAssets.find((asset) => asset.id === instance.assetId);
              const builtin = DECOR_BY_ID[instance.assetId];
              if (!custom && !builtin) return null;
              return (
                <div
                  key={instance.instanceId}
                  className="table-deco"
                  style={{
                    left: `${instance.x}%`,
                    top: `${instance.y}%`,
                    width: `calc(var(--deco-size) * ${instance.scale})`,
                    height: `calc(var(--deco-size) * ${instance.scale})`,
                    opacity: instance.opacity,
                    transform: `translate(-50%, -50%) rotate(${instance.rotation}deg)`,
                    zIndex: instance.zIndex,
                  }}
                >
                  {custom ? (
                    <img src={custom.src} alt="" draggable={false} />
                  ) : (
                    <DecorArt assetId={instance.assetId} className="table-deco-art" />
                  )}
                </div>
              );
            })}
          </div>

          <header className="top-hud">
            <div className="hud-brand">
              <span className="hud-brand-mark" aria-hidden="true">
                ✦
              </span>
              <div>
                <strong>命运织机</strong>
                <small>ZERO · FATELOOM</small>
              </div>
            </div>

            <div
              className="question-chip question-chip--display"
              data-testid="question-chip"
              aria-label="当前占卜问题与牌阵"
            >
              <span className="question-chip-label">占卜之问</span>
              <span className={`question-chip-text ${session.started && session.question ? '' : 'is-placeholder'}`}>
                {session.started && session.question ? session.question : '点右上角「问卜」写下问题与牌阵'}
              </span>
              <span className="question-chip-spread">
                {session.started ? `${spread.name} · ${spread.count} 张` : '尚未选择牌阵'}
              </span>
            </div>

            <nav className="hud-icons" aria-label="功能入口">
              <button
                type="button"
                className="hud-icon-btn hud-icon-btn--ask"
                onClick={openPrep}
                data-testid="nav-ask"
              >
                <Icon name="wand" />
                <span>问卜</span>
              </button>
              <button type="button" className="hud-icon-btn" onClick={() => setModal('library')} data-testid="nav-library">
                <Icon name="book" />
                <span>牌库</span>
              </button>
              <button type="button" className="hud-icon-btn" onClick={() => setModal('decks')} data-testid="nav-decks">
                <Icon name="cards" />
                <span>牌组</span>
              </button>
              <button type="button" className="hud-icon-btn" onClick={() => setModal('history')} data-testid="nav-history">
                <Icon name="history" />
                <span>历史</span>
              </button>
              <button
                type="button"
                className="hud-icon-btn"
                onClick={() => setEditorOpen(true)}
                data-testid="nav-editor"
              >
                <Icon name="edit" />
                <span>桌面</span>
              </button>
              <button type="button" className="hud-icon-btn" onClick={() => setModal('settings')} data-testid="nav-settings">
                <Icon name="gear" />
                <span>设置</span>
              </button>
              <button
                type="button"
                className={`hud-icon-btn ${settings.music ? 'is-on' : ''}`}
                onClick={toggleMusic}
                aria-pressed={settings.music}
                title={settings.music ? '背景音乐已开启，点击关闭' : '背景音乐已关闭，点击开启'}
                data-testid="nav-music"
              >
                <Icon name="music" />
                <span>音乐</span>
              </button>
              <button
                type="button"
                className="hud-icon-btn hud-icon-btn--ai"
                onClick={openAI}
                data-testid="nav-ai"
              >
                <Icon name="spark" />
                <span>AI 解牌</span>
              </button>
            </nav>
          </header>

          {session.started && session.phase === 'flip' && (
            <button type="button" className="flip-all-btn" data-testid="flip-all-btn" onClick={flipAllCards}>
              <Icon name="refresh" />
              <span>一键翻牌</span>
            </button>
          )}

          <main className="playfield" data-testid="playfield">
            {session.started && (
              <SpreadStage
                spread={spread}
                drawn={session.drawn}
                selectedSlot={session.selectedSlot}
                flights={flights}
                interactive={interactive}
                customLayout={savedSpreadLayout}
                onSlotClick={handleSlotClick}
              />
            )}
          </main>

          {session.started && (
            <TableDeck
              phase={session.phase}
              remaining={remaining}
              total={TOTAL_DECK}
              drawnCount={drawnCount}
              cardWidth={dealCardWidth}
              onShuffle={shuffleAndDeal}
              onDrawerTakeOut={takeOutDeck}
            />
          )}

          {!session.started && (
            <div className="empty-table" data-testid="empty-table">
              <span className="empty-table-mark" aria-hidden="true">
                ✦
              </span>
              <strong>牌桌已经铺好</strong>
              <p>点右上角「问卜」写下此刻最想问的事，选好主题与牌阵。</p>
            </div>
          )}

          <aside className="table-box-layer" aria-label="牌盒">
            <CardBox phase={session.phase} onOpen={openBox} onTakeOut={takeOutDeck} />
            <div className={`rail-hint box-hint ${session.phase === 'closed' && session.started ? 'is-inviting' : ''}`} data-testid="rail-hint">
              {session.phase === 'closed' && session.started && <span className="rail-hint-dot" />}
              {hint}
            </div>
          </aside>

          <div className="table-mascot" data-testid="table-mascot" aria-hidden="true">
            <Mascot className="table-mascot-svg" />
          </div>

          {showTray && !session.chatOpen && (
            <div className="guide-float" data-testid="guide-wrap">
              <div className="rail-guide" data-testid="guide">
                <div className="guide-bubble">
                  <span className="guide-name">织线引路人</span>
                  <p className="guide-text" data-testid="guide-text">
                    {tip}
                  </p>
                </div>
              </div>
            </div>
          )}

          <Tray
            session={session}
            spread={spread}
            selected={selectedInfo}
            thinking={thinking}
            complete={complete}
            chatMode={apiConfigured ? 'api' : 'local'}
            apiModel={aiConfig.model}
            apiFallback={apiFallback}
            streamingId={streamingId}
            onOpenAI={openAI}
            onCloseAI={closeAI}
            onSend={sendMessage}
            onStop={stopGeneration}
            onShowAll={() => setModal('meanings')}
            onStore={storeReading}
          />
        </div>
      )}

      {prepOpen && screen === 'table' && (
        <PreparationModal
          key={session.id}
          initialQuestion={session.started ? session.question : ''}
          initialTheme={session.theme}
          initialSpreadId={session.spreadId}
          locked={locked}
          started={session.started}
          hasProgress={locked}
          onConfirm={confirmPrep}
          onClose={() => setPrepOpen(false)}
          onAbandon={abandonReading}
        />
      )}

      {modal === 'decks' && <DecksModal onClose={() => setModal(null)} onToast={showToast} />}
      {modal === 'library' && (
        <LibraryModal favorites={favorites} onToggleFavorite={toggleFavorite} onClose={() => setModal(null)} />
      )}
      {modal === 'history' && (
        <HistoryModal
          history={history}
          onUpdateRecord={updateRecord}
          onDeleteRecord={deleteRecord}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'meanings' && (
        <MeaningModal
          spread={spread}
          question={session.question}
          drawn={session.drawn}
          onAskAI={askAIFromMeanings}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'settings' && (
        <SettingsModal
          motion={settings.motion}
          onToggleMotion={toggleMotion}
          sound={settings.sound}
          onToggleSound={toggleSound}
          music={settings.music}
          onToggleMusic={toggleMusic}
          aiConfig={aiConfig}
          apiKeyPresent={Boolean(apiKey.trim())}
          onSaveApi={saveApiSettings}
          onClearApiKey={clearApiKeySetting}
          onTestApi={testApiConnection}
          onClose={() => setModal(null)}
        />
      )}

      {editorOpen && (
        <Editor
          store={layouts}
          defaultSpreadId={session.spreadId}
          motion={settings.motion}
          onSaveStore={saveLayoutStore}
          onClose={() => setEditorOpen(false)}
          onToast={showToast}
        />
      )}

      <div className={`toast ${toast ? 'is-show' : ''}`} role="status" aria-live="polite" data-testid="toast">
        <Icon name="star" />
        <span>{toast?.text ?? ''}</span>
      </div>
    </div>
  );
}
