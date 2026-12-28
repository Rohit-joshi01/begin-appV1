import { project, projectMember, savedItem, task, workspaceMember, type Executor } from '@begin/db';
import type { SavedKind } from '@begin/validators';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { visibleTo } from '../ventures/ventures.repository';

/** The newest saves first; a generous cap, since nobody browses thousands of saves. */
export const SAVED_LIMIT = 200;

export async function listForUser(db: Executor, userId: string) {
  return db
    .select()
    .from(savedItem)
    .where(eq(savedItem.userId, userId))
    .orderBy(desc(savedItem.createdAt), desc(savedItem.id))
    .limit(SAVED_LIMIT);
}

export async function find(db: Executor, userId: string, kind: SavedKind, targetId: string) {
  const [row] = await db
    .select()
    .from(savedItem)
    .where(
      and(eq(savedItem.userId, userId), eq(savedItem.kind, kind), eq(savedItem.targetId, targetId)),
    )
    .limit(1);
  return row;
}

/** Saves once; saving again keeps the first save (and its date). */
export async function insert(db: Executor, userId: string, kind: SavedKind, targetId: string) {
  await db
    .insert(savedItem)
    .values({ userId, kind, targetId })
    .onConflictDoNothing({ target: [savedItem.userId, savedItem.kind, savedItem.targetId] });
}

export async function remove(db: Executor, userId: string, kind: SavedKind, targetId: string) {
  await db
    .delete(savedItem)
    .where(
      and(eq(savedItem.userId, userId), eq(savedItem.kind, kind), eq(savedItem.targetId, targetId)),
    );
}

/** Projects with the caller's roles on them, to decide what the caller may see. */
export async function projectsWithRoles(db: Executor, userId: string, ids: readonly string[]) {
  if (ids.length === 0) return [];
  return db
    .select({
      project,
      workspaceRole: workspaceMember.role,
      projectRole: projectMember.role,
    })
    .from(project)
    .leftJoin(
      workspaceMember,
      and(eq(workspaceMember.workspaceId, project.workspaceId), eq(workspaceMember.userId, userId)),
    )
    .leftJoin(
      projectMember,
      and(eq(projectMember.projectId, project.id), eq(projectMember.userId, userId)),
    )
    .where(inArray(project.id, [...ids]));
}

/** Of `ids`, the projects on Explore that the caller may see (as `GET /ventures`). */
export async function publicProjectIds(
  db: Executor,
  userId: string,
  ids: readonly string[],
): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const rows = await db
    .select({ id: project.id })
    .from(project)
    .where(and(inArray(project.id, [...ids]), visibleTo(db, userId)));
  return new Set(rows.map((r) => r.id));
}

export async function tasksByIds(db: Executor, ids: readonly string[]) {
  if (ids.length === 0) return [];
  return db
    .select({
      id: task.id,
      projectId: task.projectId,
      title: task.title,
      description: task.description,
      status: task.status,
      createdById: task.createdById,
    })
    .from(task)
    .where(inArray(task.id, [...ids]));
}
