/** The cast (DESIGN.md §3.2). Every person on the landing page is one of these ten. */
export const CAST = {
  you: { name: 'You', role: 'Curious', can: 'I want to start something' },
  meera: { name: 'Meera', role: 'Design', can: 'sketch the screens' },
  dev: { name: 'Dev', role: 'Code', can: 'build the app' },
  sana: { name: 'Sana', role: 'Writing', can: 'write the words' },
  kabir: { name: 'Kabir', role: 'Hardware', can: 'wire the hardware' },
  isha: { name: 'Isha', role: 'Research', can: 'talk to users' },
  nisha: { name: 'Nisha', role: 'Growth', can: 'find the first users' },
  farhan: { name: 'Farhan', role: 'Finance', can: 'run the numbers' },
  ishaan: { name: 'Ishaan', role: 'Product', can: 'plan the product' },
  riya: { name: 'Riya', role: 'Video', can: 'film the demo' },
} as const;

export type Who = keyof typeof CAST;

export const EVERYONE = Object.keys(CAST) as Who[];

/** The six faces in the hero picker: three feminine, three masculine. */
export const PICKABLE: readonly Who[] = ['meera', 'dev', 'sana', 'kabir', 'isha', 'farhan'];

export function nameOf(who: Who): string {
  return CAST[who].name;
}

/** "Meera's seat", or "Your seat" before a character is picked. */
export function seatLabel(who: Who): string {
  return who === 'you' ? 'Your seat' : `${CAST[who].name}'s seat`;
}

/** Three teammates for the team beat, never the visitor's own character, in a stable order. */
export function teammatesFor(who: Who): [Who, Who, Who] {
  const order: Who[] = ['meera', 'kabir', 'sana', 'dev', 'isha'];
  const picked = order.filter((w) => w !== who);
  return [picked[0] ?? 'meera', picked[1] ?? 'kabir', picked[2] ?? 'sana'];
}

/** People seated at the round table in places/round-table.svg. */
export const SEATED: readonly Who[] = ['meera', 'dev', 'sana', 'kabir', 'nisha'];
