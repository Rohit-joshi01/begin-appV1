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
  start: 'idea' | 'join' | 'both' | null;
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
   * Saved people, keyed `person:<id>`. Posts used to be saved here too (`ask:`, `venture:`,
   * `post:` keys); they now live on the account and old ones are moved there once.
   */
  saved: Record<string, true>;
  related: Record<string, true>;
  extras: Record<string, ProfileExtras>;
  toggleSaved: (key: string) => boolean;
  /** Drops saves once they have moved to the account (see features/saved). */
  forgetSaved: (keys: readonly string[]) => void;
  toggleRelated: (key: string) => boolean;
  setExtras: (userId: string, patch: Partial<ProfileExtras>) => void;
}

function toggle(map: Record<string, true>, key: string): [Record<string, true>, boolean] {
  if (map[key]) {
    return [Object.fromEntries(Object.entries(map).filter(([k]) => k !== key)), false];
  }
  return [{ ...map, [key]: true }, true];
}

/**
 * Per-browser state: saves, "relate" marks and profile extras. The API has no endpoints for
 * these yet (docs/frontend-integration.md), so they are labelled "saved on this device".
 * `skipHydration` keeps the first client render identical to the server render; the provider
 * rehydrates from localStorage after mount.
 */
export function createLocalStore() {
  return createStore<LocalState>()(
    persist(
      (set, get) => ({
        saved: {},
        related: {},
        extras: {},
        toggleSaved: (key) => {
          const [saved, on] = toggle(get().saved, key);
          set({ saved });
          return on;
        },
        forgetSaved: (keys) =>
          set((s) => ({
            saved: Object.fromEntries(Object.entries(s.saved).filter(([k]) => !keys.includes(k))),
          })),
        toggleRelated: (key) => {
          const [related, on] = toggle(get().related, key);
          set({ related });
          return on;
        },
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
        partialize: (s) => ({ saved: s.saved, related: s.related, extras: s.extras }),
      },
    ),
  );
}

export type LocalStore = ReturnType<typeof createLocalStore>;
