import { createStore } from 'zustand/vanilla';

export interface SayHelloTarget {
  userId: string;
  name: string;
  /** Prefilled note; built from the current "I need..." sentence when known. */
  note: string;
}

export interface Toast {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'error';
}

export interface UiState {
  personPanelId: string | null;
  sayHello: SayHelloTarget | null;
  /** Open "Post an ask" dialog and its starting title, or null when closed. */
  postAsk: { title: string; ventureId?: string | undefined } | null;
  mobileSearchOpen: boolean;
  toasts: Toast[];
  openPerson: (userId: string) => void;
  closePerson: () => void;
  openSayHello: (target: SayHelloTarget) => void;
  closeSayHello: () => void;
  openPostAsk: (init?: { title?: string; ventureId?: string | undefined }) => void;
  closePostAsk: () => void;
  setMobileSearchOpen: (open: boolean) => void;
  toast: (message: string, tone?: Toast['tone']) => number;
  dismissToast: (id: number) => void;
}

/** Panels, dialogs and transient feedback. One instance per React tree (SSR-safe). */
export function createUiStore() {
  let nextToast = 1;
  return createStore<UiState>()((set) => ({
    personPanelId: null,
    sayHello: null,
    postAsk: null,
    mobileSearchOpen: false,
    toasts: [],
    openPerson: (personPanelId) => {
      set({ personPanelId });
    },
    closePerson: () => {
      set({ personPanelId: null });
    },
    openSayHello: (sayHello) => {
      set({ sayHello });
    },
    closeSayHello: () => {
      set({ sayHello: null });
    },
    openPostAsk: (init) => {
      set({ postAsk: { title: init?.title ?? '', ventureId: init?.ventureId } });
    },
    closePostAsk: () => {
      set({ postAsk: null });
    },
    setMobileSearchOpen: (mobileSearchOpen) => {
      set({ mobileSearchOpen });
    },
    toast: (message, tone = 'success') => {
      const id = nextToast++;
      set((s) => ({ toasts: [...s.toasts.slice(-2), { id, message, tone }] }));
      return id;
    },
    dismissToast: (id) => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    },
  }));
}

export type UiStore = ReturnType<typeof createUiStore>;
