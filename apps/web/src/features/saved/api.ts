import type { SavedKind } from '@begin/validators';
import type { ApiClient } from '~/lib/api';
import { unwrap } from '~/lib/api-error';
import type { SavedItem } from '~/types/api';

export type { SavedItem, SavedKind };

/** What a Save button points at: a venture (its project id) or an ask (its task id). */
export interface SaveTarget {
  kind: SavedKind;
  targetId: string;
}

export function savedKey({ kind, targetId }: SaveTarget): string {
  return `${kind}:${targetId}`;
}

/** Everything you saved on your account, newest save first. Gone or hidden posts are left out. */
export async function fetchSaved(api: ApiClient): Promise<SavedItem[]> {
  return unwrap(api.api.v1.saved.$get());
}

/** Saves a post to your account. Saving one twice keeps a single save. */
export async function saveItem(api: ApiClient, target: SaveTarget): Promise<SavedItem> {
  return unwrap(api.api.v1.saved.$put({ json: target }));
}

export async function unsaveItem(api: ApiClient, target: SaveTarget): Promise<void> {
  await unwrap(api.api.v1.saved[':kind'][':targetId'].$delete({ param: target }));
}

/** Where a saved post opens: your team's own pages, or the venture's page on Explore. */
export function savedHref(item: SavedItem): string | null {
  if (item.kind === 'ask') {
    if (item.workspaceId) return item.open ? `/app/open-calls?ask=${item.targetId}` : null;
    return item.open ? `/app/ventures?tab=explore&v=${encodeURIComponent(item.ventureId)}` : null;
  }
  return item.workspaceId
    ? `/app/ventures?v=${item.workspaceId}`
    : `/app/ventures?tab=explore&v=${encodeURIComponent(item.ventureId)}`;
}
