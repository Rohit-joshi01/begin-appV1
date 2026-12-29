/** Marks an element as someone's name or picture; see features/people/PersonHoverCard. */
export const PERSON_HOVER = 'data-person-hover';

/**
 * Spread on a name or picture: resting the mouse on it shows that person's profile card.
 * Without an id (someone who left, a group chat) nothing happens.
 */
export function personHover(userId: string | null | undefined): { [PERSON_HOVER]?: string } {
  return userId ? { [PERSON_HOVER]: userId } : {};
}

export const CARD_WIDTH = 320;
const GAP = 8;
const EDGE = 12;
/** Room a full card needs; with less than this below the name it opens on the roomier side. */
const ROOM = 340;

export interface CardPlace {
  left: number;
  maxHeight: number;
  top?: number;
  bottom?: number;
}

/**
 * Where the card goes: under the name, or above it when there is more room there, and never
 * past the window's edges. Above, it is pinned by its bottom so it stays by the name as it fills.
 */
export function placeCard(
  name: Pick<DOMRect, 'left' | 'top' | 'bottom'>,
  view: { width: number; height: number },
): CardPlace {
  const left = Math.max(EDGE, Math.min(name.left, view.width - CARD_WIDTH - EDGE));
  const below = view.height - name.bottom - GAP - EDGE;
  const above = name.top - GAP - EDGE;
  return below >= ROOM || below >= above
    ? { left, top: name.bottom + GAP, maxHeight: below }
    : { left, bottom: view.height - name.top + GAP, maxHeight: above };
}
