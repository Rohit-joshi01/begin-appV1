import type { Database } from '@begin/db';
import { currentStageIndex, VENTURE_STAGES, type ListVenturesQuery } from '@begin/validators';
import { notFound } from '../../lib/errors';
import { buildPageMeta, type Page } from '../../lib/pagination';
import * as repo from './ventures.repository';
import type { VentureDetail, VentureSummary } from './ventures.types';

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
  const { items, total } = await repo.listPublic(db, viewerId, query);
  return {
    items: await summarize(db, viewerId, items),
    meta: buildPageMeta(query.page, query.pageSize, total),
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
