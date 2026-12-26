import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  BUILTIN_DECKS,
  loadActiveDeckId,
  loadCustomDecks,
  removeCustomDeck,
  saveActiveDeckId,
  saveCustomDeck,
  type DeckDef,
} from '../lib/decks';

interface DeckContextValue {
  decks: DeckDef[];
  activeDeck: DeckDef;
  activeDeckId: string;
  loaded: boolean;
  chooseDeck: (id: string) => void;
  saveDeck: (deck: DeckDef) => Promise<boolean>;
  deleteDeck: (id: string) => Promise<boolean>;
}

const fallback: DeckContextValue = {
  decks: BUILTIN_DECKS,
  activeDeck: BUILTIN_DECKS[0],
  activeDeckId: BUILTIN_DECKS[0].id,
  loaded: true,
  chooseDeck: () => undefined,
  saveDeck: async () => false,
  deleteDeck: async () => false,
};

const DeckContext = createContext<DeckContextValue>(fallback);

export function useDecks(): DeckContextValue {
  return useContext(DeckContext);
}

export function DeckProvider({ children }: { children: ReactNode }) {
  const [customDecks, setCustomDecks] = useState<DeckDef[]>([]);
  const [activeDeckId, setActiveDeckId] = useState<string>(() => loadActiveDeckId());
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    loadCustomDecks().then((list) => {
      if (!alive) return;
      setCustomDecks(list);
      setLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  const decks = useMemo(() => [...BUILTIN_DECKS, ...customDecks], [customDecks]);

  const activeDeck = useMemo(() => {
    const found = decks.find((deck) => deck.id === activeDeckId);
    if (found) return found;
    if (loaded && activeDeckId !== BUILTIN_DECKS[0].id) {
      saveActiveDeckId(BUILTIN_DECKS[0].id);
    }
    return BUILTIN_DECKS[0];
  }, [activeDeckId, decks, loaded]);

  const chooseDeck = useCallback((id: string) => {
    if (!id) return;
    saveActiveDeckId(id);
    setActiveDeckId(id);
  }, []);

  const saveDeck = useCallback(async (deck: DeckDef) => {
    const ok = await saveCustomDeck(deck);
    if (!ok) return false;
    setCustomDecks((prev) => {
      const rest = prev.filter((item) => item.id !== deck.id);
      return [deck, ...rest];
    });
    return true;
  }, []);

  const deleteDeck = useCallback(
    async (id: string) => {
      const target = customDecks.find((deck) => deck.id === id);
      if (!target) return false;
      const ok = await removeCustomDeck(id);
      if (!ok) return false;
      setCustomDecks((prev) => prev.filter((deck) => deck.id !== id));
      if (activeDeckId === id) {
        saveActiveDeckId(BUILTIN_DECKS[0].id);
        setActiveDeckId(BUILTIN_DECKS[0].id);
      }
      return true;
    },
    [activeDeckId, customDecks],
  );

  const value = useMemo<DeckContextValue>(
    () => ({ decks, activeDeck, activeDeckId: activeDeck.id, loaded, chooseDeck, saveDeck, deleteDeck }),
    [activeDeck, chooseDeck, decks, deleteDeck, loaded, saveDeck],
  );

  return <DeckContext.Provider value={value}>{children}</DeckContext.Provider>;
}
