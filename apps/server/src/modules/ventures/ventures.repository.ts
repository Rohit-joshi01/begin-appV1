import {
  milestone,
  project,
  task,
  user,
  userProfile,
  workspaceMember,
  type Executor,
} from '@begin/db';
import { VENTURE_STAGES, type PaginationQuery, type TaskStatus } from '@begin/validators';
import {
  and,
  asc,
  count,
  desc,
  eq,
  exists,
  inArray,
  lt,
  ne,
  not,
  or,
  sql,
  type AnyColumn,
  type SQL,
} from 'drizzle-orm';
import type { Cursor } from '../../lib/cursor';
import { pageOffset } from '../../lib/pagination';
import { containsText } from '../../lib/sql';
import { notBlockedWith } from '../safety/safety.repository';
import type { VentureLead, VentureOpenCall } from './ventures.types';

const LEAD_ROLES = ['owner', 'admin'] as const;
export const OPEN_CALL_STATUSES: TaskStatus[] = ['todo', 'in_progress', 'in_review'];
const MAX_OPEN_CALLS = 100;

const ventureColumns = {
  id: project.id,
  workspaceId: project.workspaceId,
  name: project.name,
  description: project.description,
  createdAt: project.createdAt,
};

/**
 * What `viewerId` may see here: public, not archived, and not led by someone they blocked or
 * who blocked them. Every read of a public venture goes through this condition.
 */
export function visibleTo(db: Executor, viewerId: string): SQL | undefined {
  return and(
    eq(project.visibility, 'public'),
    ne(project.status, 'archived'),
    not(
      exists(
        db
          .select({ one: sql`1` })
          .from(workspaceMember)
          .where(
            and(
              eq(workspaceMember.workspaceId, project.workspaceId),
              inArray(workspaceMember.role, [...LEAD_ROLES]),
              not(notBlockedWith(viewerId, workspaceMember.userId)),
            ),
          ),
      ),
    ),
  );
}

export async function listPublic(db: Executor, viewerId: string, query: PaginationQuery) {
  const where = visibleTo(db, viewerId);
  const [items, [totalRow]] = await Promise.all([
    db
      .select(ventureColumns)
      .from(project)
      .where(where)
      .orderBy(desc(project.createdAt), desc(project.id))
      .limit(query.pageSize)
      .offset(pageOffset(query.page, query.pageSize)),
    db.select({ total: count() }).from(project).where(where),
  ]);
  return { items, total: totalRow?.total ?? 0 };
}

/**
 * Every public venture a search compares, newest first. Past `limit`, those that contain `q` as
 * typed come first, so they are never the ones left out.
 */
export function searchCandidates(db: Executor, viewerId: string, q: string, limit: number) {
  const asTyped = or(containsText(project.name, q), containsText(project.description, q));
  return db
    .select(ventureColumns)
    .from(project)
    .where(visibleTo(db, viewerId))
    .orderBy(desc(sql`coalesce(${asTyped}, 0)`), desc(project.createdAt), desc(project.id))
    .limit(limit);
}

/** Rows strictly after `cursor` in `(createdAt DESC, id DESC)` order. */
function after(cursor: Cursor | undefined, at: AnyColumn, id: AnyColumn): SQL | undefined {
  if (!cursor) return undefined;
  const when = new Date(cursor.at);
  return or(lt(at, when), and(eq(at, when), lt(id, cursor.id)));
}

/** Public ventures as timeline posts, newest first. */
export function venturePosts(
  db: Executor,
  viewerId: string,
  cursor: Cursor | undefined,
  limit: number,
) {
  return db
    .select(ventureColumns)
    .from(project)
    .where(and(visibleTo(db, viewerId), after(cursor, project.createdAt, project.id)))
    .orderBy(desc(project.createdAt), desc(project.id))
    .limit(limit);
}

/** Open calls on public ventures as timeline posts, newest first. */
export function openCallPosts(
  db: Executor,
  viewerId: string,
  cursor: Cursor | undefined,
  limit: number,
) {
  return db
    .select({
      id: task.id,
      title: task.title,
      description: task.description,
      createdAt: task.createdAt,
      projectId: task.projectId,
    })
    .from(task)
    .innerJoin(project, eq(project.id, task.projectId))
    .where(
      and(
        inArray(task.status, OPEN_CALL_STATUSES),
        visibleTo(db, viewerId),
        after(cursor, task.createdAt, task.id),
      ),
    )
    .orderBy(desc(task.createdAt), desc(task.id))
    .limit(limit);
}

export function findPublicByIds(db: Executor, viewerId: string, ids: string[]) {
  return db
    .select(ventureColumns)
    .from(project)
    .where(and(inArray(project.id, ids), visibleTo(db, viewerId)));
}

export async function findPublic(db: Executor, viewerId: string, projectId: string) {
  const [row] = await db
    .select(ventureColumns)
    .from(project)
    .where(and(eq(project.id, projectId), visibleTo(db, viewerId)))
    .limit(1);
  return row;
}

/** Only the four stage milestones: any other milestone is the team's own business. */
export function stageMilestones(db: Executor, projectIds: string[]) {
  return db
    .select({
      projectId: milestone.projectId,
      title: milestone.title,
      status: milestone.status,
    })
    .from(milestone)
    .where(
      and(inArray(milestone.projectId, projectIds), inArray(milestone.title, [...VENTURE_STAGES])),
    );
}

export function openCallCounts(db: Executor, projectIds: string[]) {
  return db
    .select({ projectId: task.projectId, total: count() })
    .from(task)
    .where(and(inArray(task.projectId, projectIds), inArray(task.status, OPEN_CALL_STATUSES)))
    .groupBy(task.projectId);
}

export function openCalls(db: Executor, projectId: string): Promise<VentureOpenCall[]> {
  return db
    .select({
      id: task.id,
      title: task.title,
      description: task.description,
      createdAt: task.createdAt,
    })
    .from(task)
    .where(and(eq(task.projectId, projectId), inArray(task.status, OPEN_CALL_STATUSES)))
    .orderBy(desc(task.createdAt), desc(task.id))
    .limit(MAX_OPEN_CALLS);
}

/** Owners and admins with a public profile. Other members are never listed. */
export function leads(
  db: Executor,
  workspaceIds: string[],
): Promise<(VentureLead & { workspaceId: string })[]> {
  return db
    .select({
      workspaceId: workspaceMember.workspaceId,
      userId: user.id,
      name: user.name,
      image: user.image,
    })
    .from(workspaceMember)
    .innerJoin(user, eq(user.id, workspaceMember.userId))
    .innerJoin(userProfile, eq(userProfile.userId, workspaceMember.userId))
    .where(
      and(
        inArray(workspaceMember.workspaceId, workspaceIds),
        inArray(workspaceMember.role, [...LEAD_ROLES]),
        eq(userProfile.isPublic, true),
      ),
    )
    .orderBy(desc(workspaceMember.role), asc(user.name), asc(user.id));
}

/** Which of these workspaces the viewer belongs to. */
export async function memberOf(
  db: Executor,
  viewerId: string,
  workspaceIds: string[],
): Promise<Set<string>> {
  const rows = await db
    .select({ workspaceId: workspaceMember.workspaceId })
    .from(workspaceMember)
    .where(
      and(eq(workspaceMember.userId, viewerId), inArray(workspaceMember.workspaceId, workspaceIds)),
    );
  return new Set(rows.map((r) => r.workspaceId));
}
