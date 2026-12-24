import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useStore } from 'zustand';
import {
  createLocalStore,
  DEFAULT_EXTRAS,
  type LocalState,
  type LocalStore,
  type ProfileExtras,
} from './local';
import { createPeopleStore, type PeopleState, type PeopleStore } from './people';
import { createUiStore, type UiState, type UiStore } from './ui';

interface Stores {
  ui: UiStore;
  people: PeopleStore;
  local: LocalStore;
}

const StoresContext = createContext<Stores | null>(null);

export function createStores(): Stores {
  return { ui: createUiStore(), people: createPeopleStore(), local: createLocalStore() };
}

/** Creates fresh stores for this tree, so nothing is shared between server requests. */
export function StoresProvider({ children, stores }: { children: ReactNode; stores?: Stores }) {
  const [value] = useState(() => stores ?? createStores());
  useEffect(() => {
    void value.local.persist.rehydrate();
  }, [value]);
  return <StoresContext.Provider value={value}>{children}</StoresContext.Provider>;
}

function useStores(): Stores {
  const stores = useContext(StoresContext);
  if (!stores) throw new Error('StoresProvider is missing');
  return stores;
}

export function useUi<T>(selector: (s: UiState) => T): T {
  return useStore(useStores().ui, selector);
}

export function usePeopleState<T>(selector: (s: PeopleState) => T): T {
  return useStore(useStores().people, selector);
}

export function useLocal<T>(selector: (s: LocalState) => T): T {
  return useStore(useStores().local, selector);
}

const NO_EXTRAS: ProfileExtras = DEFAULT_EXTRAS;

export function useExtras(userId: string | undefined): ProfileExtras {
  return useLocal((s) => (userId ? (s.extras[userId] ?? NO_EXTRAS) : NO_EXTRAS));
}
