import type { Database } from '@begin/db';
import {
  currentStageIndex,
  searchByText,
  VENTURE_STAGES,
  type ListVenturesQuery,
  type VentureFeedQuery,
} from '@begin/validators';
import { decodeCursor, toCursorPage, type CursorPage } from '../../lib/cursor';
import { notFound } from '../../lib/errors';
import { buildPageMeta, MAX_SEARCH_CANDIDATES, pageOffset, type Page } from '../../lib/pagination';
import * as repo from './ventures.repository';
import type { VentureDetail, VentureFeedItem, VentureSummary } from './ventures.types';

type VentureRow = NonNullable<Awaited<ReturnType<typeof repo.findPublic>>>;

/** Adds stage, open-call count, leads and the caller's membership to public projects. */
async function summarize(
  db: Database,
  viewerId: string,
  rows: VentureRow[],
): Promise<VentureSummary[]> {
  if (rows.length === 0) return [];
  const projectIds = rows.map((r) => r.id);
  const workspaceIds = [...new Set(rows.map((r) => r.workspaceId))];
  const [milestones, counts, leads, mine] = await Promise.all([
    repo.stageMilestones(db, projectIds),
    repo.openCallCounts(db, projectIds),
    repo.leads(db, workspaceIds),
    repo.memberOf(db, viewerId, workspaceIds),
  ]);
  const countOf = new Map(counts.map((c) => [c.projectId, c.total]));
  return rows.map((r) => ({
    id: r.id,
    workspaceId: mine.has(r.workspaceId) ? r.workspaceId : null,
    name: r.name,
    description: r.description,
    stage:
      VENTURE_STAGES[currentStageIndex(milestones.filter((m) => m.projectId === r.id))] ?? 'Idea',
    openCallCount: countOf.get(r.id) ?? 0,
    leads: leads
      .filter((l) => l.workspaceId === r.workspaceId)
      .map(({ userId, name, image }) => ({ userId, name, image })),
    createdAt: r.createdAt,
  }));
}

export async function listVentures(
  db: Database,
  viewerId: string,
  query: ListVenturesQuery,
): Promise<Page<VentureSummary>> {
  const { q, page, pageSize } = query;
  if (!q) {
    const { items, total } = await repo.listPublic(db, viewerId, query);
    return {
      items: await summarize(db, viewerId, items),
      meta: buildPageMeta(page, pageSize, total),
    };
  }
  const candidates = await repo.searchCandidates(db, viewerId, q, MAX_SEARCH_CANDIDATES);
  const found = searchByText(q, candidates, (v) => [
    { text: v.name, weight: 3 },
    { text: v.description, weight: 1 },
  ]);
  const start = pageOffset(page, pageSize);
  return {
    items: await summarize(db, viewerId, found.slice(start, start + pageSize)),
    meta: buildPageMeta(page, pageSize, found.length),
  };
}

/** 404 for anything not public to the caller, so private project ids cannot be probed. */
export async function getVenture(
  db: Database,
  viewerId: string,
  projectId: string,
): Promise<VentureDetail> {
  const row = await repo.findPublic(db, viewerId, projectId);
  if (!row) throw notFound('Venture');
  const [[summary], openCalls] = await Promise.all([
    summarize(db, viewerId, [row]),
    repo.openCalls(db, projectId),
  ]);
  if (!summary) throw notFound('Venture');
  return { ...summary, openCalls };
}

/**
 * The public timeline: new venture pages and open calls on public ventures, newest first.
 * Both kinds are read past the cursor with one extra row, merged, and cut to `limit`, so a
 * page is exact even when one kind dominates.
 */
export async function ventureFeed(
  db: Database,
  viewerId: string,
  query: VentureFeedQuery,
): Promise<CursorPage<VentureFeedItem>> {
  const cursor = query.cursor ? decodeCursor(query.cursor) : undefined;
  const take = query.limit + 1;
  const [ventures, calls] = await Promise.all([
    repo.venturePosts(db, viewerId, cursor, take),
    repo.openCallPosts(db, viewerId, cursor, take),
  ]);
  const posts = [
    ...ventures.map((v) => ({
      kind: 'venture' as const,
      id: v.id,
      createdAt: v.createdAt,
      projectId: v.id,
      call: null,
    })),
    ...calls.map((c) => ({
      kind: 'open_call' as const,
      id: c.id,
      createdAt: c.createdAt,
      projectId: c.projectId,
      call: { id: c.id, title: c.title, description: c.description, createdAt: c.createdAt },
    })),
  ]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || (a.id < b.id ? 1 : -1))
    .slice(0, take);

  const page = toCursorPage(posts, query.limit, (p) => ({ at: p.createdAt.getTime(), id: p.id }));
  const projectIds = [...new Set(page.items.map((p) => p.projectId))];
  const known = new Map(ventures.map((v) => [v.id, v]));
  const missing = projectIds.filter((id) => !known.has(id));
  if (missing.length) {
    for (const v of await repo.findPublicByIds(db, viewerId, missing)) known.set(v.id, v);
  }
  const rows = projectIds.flatMap((id) => known.get(id) ?? []);
  const summaries = new Map((await summarize(db, viewerId, rows)).map((v) => [v.id, v]));
  return {
    nextCursor: page.nextCursor,
    items: page.items.flatMap((p) => {
      const venture = summaries.get(p.projectId);
      return venture
        ? [{ kind: p.kind, id: p.id, createdAt: p.createdAt, venture, openCall: p.call }]
        : [];
    }),
  };
}
