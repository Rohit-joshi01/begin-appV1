import type { ApiClient } from '~/lib/api';
import { unwrap, unwrapCursorPage, unwrapPage, type PageMeta } from '~/lib/api-error';
import { parseAskDescription, type AskDetails } from '~/lib/ask-format';
import { parseVentureDescription, STAGES, type VentureText } from '~/lib/venture-format';
import type { PublicVentureSummary, VentureFeedEntry } from '~/types/api';

const PAGE_SIZE = 20;
const FEED_PAGE_SIZE = 20;

/** What the team is told before a venture goes on Explore. Keep it true to `GET /ventures`. */
export const EXPLORE_SHARES =
  'Everyone on Begin can see its name, description, stage and open calls, and who leads it. Messages and the member list stay with your team.';

/** A venture its team put on Explore, as anyone signed in sees it. */
export interface PublicVenture {
  id: string;
  /** Set only when the viewer is on the team; opens the team's own page. */
  workspaceId: string | null;
  name: string;
  text: VentureText;
  stageIndex: number;
  openCallCount: number;
  leads: PublicVentureSummary['leads'];
}

export interface PublicOpenCall {
  id: string;
  title: string;
  details: AskDetails;
}

export interface PublicVentureDetail extends PublicVenture {
  openCalls: PublicOpenCall[];
}

export interface PublicVenturePage {
  items: PublicVenture[];
  meta: PageMeta;
}

function toPublicVenture(v: PublicVentureSummary): PublicVenture {
  return {
    id: v.id,
    workspaceId: v.workspaceId,
    name: v.name,
    text: parseVentureDescription(v.description),
    stageIndex: STAGES.indexOf(v.stage),
    openCallCount: v.openCallCount,
    leads: v.leads,
  };
}

export async function fetchPublicVentures(
  api: ApiClient,
  q = '',
  page = 1,
): Promise<PublicVenturePage> {
  const query: { page: string; pageSize: string; q?: string } = {
    page: String(page),
    pageSize: String(PAGE_SIZE),
  };
  if (q) query.q = q;
  const { items, meta } = await unwrapPage(api.api.v1.ventures.$get({ query }));
  return { items: items.map(toPublicVenture), meta };
}

export async function fetchPublicVenture(api: ApiClient, id: string): Promise<PublicVentureDetail> {
  const v = await unwrap(api.api.v1.ventures[':projectId'].$get({ param: { projectId: id } }));
  return {
    ...toPublicVenture(v),
    openCalls: v.openCalls.map((c) => ({
      id: c.id,
      title: c.title,
      details: parseAskDescription(c.description),
    })),
  };
}

/** One post on the public timeline: a venture going on Explore, or one of its open calls. */
export interface FeedPost {
  kind: VentureFeedEntry['kind'];
  id: string;
  at: string;
  venture: PublicVenture;
  openCall: PublicOpenCall | null;
}

export interface FeedPage {
  items: FeedPost[];
  nextCursor: string | null;
}

export async function fetchVentureFeed(api: ApiClient, cursor: string | null): Promise<FeedPage> {
  const query: { limit: string; cursor?: string } = { limit: String(FEED_PAGE_SIZE) };
  if (cursor) query.cursor = cursor;
  const { items, nextCursor } = await unwrapCursorPage(api.api.v1.ventures.feed.$get({ query }));
  return {
    nextCursor,
    items: items.map((p) => ({
      kind: p.kind,
      id: p.id,
      at: p.createdAt,
      venture: toPublicVenture(p.venture),
      openCall: p.openCall
        ? {
            id: p.openCall.id,
            title: p.openCall.title,
            details: parseAskDescription(p.openCall.description),
          }
        : null,
    })),
  };
}

/** The search text from a URL, as the API accepts it. */
export function exploreSearch(params: URLSearchParams): string {
  return (params.get('q') ?? '').trim().slice(0, 100);
}
