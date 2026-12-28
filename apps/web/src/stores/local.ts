import { createJSONStorage, persist } from 'zustand/middleware';
import { createStore } from 'zustand/vanilla';

/** Profile details kept only in this browser because the API has no field for them. */
export interface ProfileExtras {
  /** Kept locally so a hidden year/branch is still editable (it is left out of the headline). */
  year: string;
  branch: string;
  hideYear: boolean;
  hideBranch: boolean;
  allowIntros: boolean;
  start: 'idea' | 'join' | null;
  desktopAlerts: boolean;
}

export const DEFAULT_EXTRAS: ProfileExtras = {
  year: '',
  branch: '',
  hideYear: false,
  hideBranch: false,
  allowIntros: true,
  start: null,
  desktopAlerts: false,
};

export interface LocalState {
  /**
   * Posts saved in this browser (`ask:`, `venture:`, `post:` keys) before saves moved to the
   * account; they are moved there once. Nothing new is added.
   */
  saved: Record<string, true>;
  extras: Record<string, ProfileExtras>;
  /** Drops saves once they have moved to the account (see features/saved). */
  forgetSaved: (keys: readonly string[]) => void;
  setExtras: (userId: string, patch: Partial<ProfileExtras>) => void;
}

/**
 * Per-browser state: profile extras, which the API has no fields for yet
 * (docs/frontend-integration.md). Saves and likes are on the account (features/saved,
 * features/likes).
 * `skipHydration` keeps the first client render identical to the server render; the provider
 * rehydrates from localStorage after mount.
 */
export function createLocalStore() {
  return createStore<LocalState>()(
    persist(
      (set) => ({
        saved: {},
        extras: {},
        forgetSaved: (keys) =>
          set((s) => ({
            saved: Object.fromEntries(Object.entries(s.saved).filter(([k]) => !keys.includes(k))),
          })),
        setExtras: (userId, patch) =>
          set((s) => ({
            extras: { ...s.extras, [userId]: { ...DEFAULT_EXTRAS, ...s.extras[userId], ...patch } },
          })),
      }),
      {
        name: 'begin-local',
        version: 1,
        storage: createJSONStorage(() => localStorage),
        skipHydration: true,
        partialize: (s) => ({ saved: s.saved, extras: s.extras }),
      },
    ),
  );
}

export type LocalStore = ReturnType<typeof createLocalStore>;
