import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Who } from './cast';
import type { GiveHours, GiveSkill } from './content';

export interface GiveChoice {
  skill: GiveSkill;
  hours: GiveHours;
}

interface Companion {
  /** The character the visitor picked in the hero; 'you' until they pick. */
  who: Who;
  picked: boolean;
  pick: (who: Who) => void;
  /** What the visitor said they can give in the matchmaker, if anything. */
  give: GiveChoice | null;
  setGive: (g: GiveChoice) => void;
}

const Ctx = createContext<Companion | null>(null);

/** Shares the picked character and the matchmaker choice with every section (DESIGN.md §5). */
export function CompanionProvider({ children }: { children: ReactNode }) {
  const [who, setWho] = useState<Who>('you');
  const [picked, setPicked] = useState(false);
  const [give, setGive] = useState<GiveChoice | null>(null);
  const value = useMemo<Companion>(
    () => ({
      who,
      picked,
      pick: (w) => {
        setWho(w);
        setPicked(true);
      },
      give,
      setGive,
    }),
    [who, picked, give],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCompanion(): Companion {
  const c = useContext(Ctx);
  if (!c) throw new Error('useCompanion needs a CompanionProvider');
  return c;
}
