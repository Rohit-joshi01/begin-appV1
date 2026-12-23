import { hoursLabel } from '~/lib/profile-format';
import type { Venture } from '../ventures/api';

export interface UpdateItem {
  id: string;
  kind: 'ask' | 'venture';
  ventureId: string;
  ventureName: string;
  title: string;
  meta: string | null;
  at: string;
  askId?: string;
}

/** "Notes bot needs help: Design the booking screen" / "Notes bot started a page". */
export function buildUpdates(ventures: readonly Venture[]): UpdateItem[] {
  const items: UpdateItem[] = [];
  for (const v of ventures) {
    items.push({
      id: `venture:${v.id}`,
      kind: 'venture',
      ventureId: v.id,
      ventureName: v.name,
      title: `${v.name} started a page`,
      meta: null,
      at: v.createdAt,
    });
    for (const ask of v.asks) {
      items.push({
        id: `ask:${ask.id}`,
        kind: 'ask',
        ventureId: v.id,
        ventureName: v.name,
        title: `${v.name} needs help: ${ask.title}`,
        meta: hoursLabel(ask.details.hours, 'long'),
        at: ask.createdAt,
        askId: ask.id,
      });
    }
  }
  return items.sort((a, b) => b.at.localeCompare(a.at));
}
