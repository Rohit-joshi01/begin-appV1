import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Who } from './cast';

interface Companion {
  /** The character the visitor picked in the hero; 'you' until they pick. */
  who: Who;
  picked: boolean;
  pick: (who: Who) => void;
}

const Ctx = createContext<Companion | null>(null);

/** Shares the picked character with every section (DESIGN.md §5). */
export function CompanionProvider({ children }: { children: ReactNode }) {
  const [who, setWho] = useState<Who>('you');
  const [picked, setPicked] = useState(false);
  const value = useMemo<Companion>(
    () => ({
      who,
      picked,
      pick: (w) => {
        setWho(w);
        setPicked(true);
      },
    }),
    [who, picked],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCompanion(): Companion {
  const c = useContext(Ctx);
  if (!c) throw new Error('useCompanion needs a CompanionProvider');
  return c;
}
