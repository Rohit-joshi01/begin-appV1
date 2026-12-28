import { workspace, workspaceMember, type Executor } from '@begin/db';
import type { UpdateWorkspaceInput } from '@begin/validators';
import { and, count, desc, eq, getTableColumns, gt } from 'drizzle-orm';
import { pageOffset } from '../../lib/pagination';
import type { WorkspaceRow, WorkspaceWithRole } from './workspaces.types';

export async function insertWithOwner(
  db: Executor,
  data: { name: string; slug: string; description: string | null },
  ownerId: string,
): Promise<WorkspaceRow> {
  const [row] = await db
    .insert(workspace)
    .values({ ...data, createdById: ownerId })
    .returning();
  if (!row) throw new Error('Workspace insert returned no row');
  await db.insert(workspaceMember).values({ workspaceId: row.id, userId: ownerId, role: 'owner' });
  return row;
}

/** Whether this person already created a workspace with this name after `since`. */
export async function createdSince(
  db: Executor,
  userId: string,
  name: string,
  since: Date,
): Promise<boolean> {
  const [row] = await db
    .select({ id: workspace.id })
    .from(workspace)
    .where(
      and(
        eq(workspace.createdById, userId),
        eq(workspace.name, name),
        gt(workspace.createdAt, since),
      ),
    )
    .limit(1);
  return row !== undefined;
}

export async function listForUser(
  db: Executor,
  userId: string,
  page: number,
  pageSize: number,
): Promise<{ items: WorkspaceWithRole[]; total: number }> {
  const [items, [totalRow]] = await Promise.all([
    db
      .select({ ...getTableColumns(workspace), role: workspaceMember.role })
      .from(workspaceMember)
      .innerJoin(workspace, eq(workspace.id, workspaceMember.workspaceId))
      .where(eq(workspaceMember.userId, userId))
      .orderBy(desc(workspace.createdAt), desc(workspace.id))
      .limit(pageSize)
      .offset(pageOffset(page, pageSize)),
    db.select({ total: count() }).from(workspaceMember).where(eq(workspaceMember.userId, userId)),
  ]);
  return { items, total: totalRow?.total ?? 0 };
}

export async function findById(db: Executor, id: string): Promise<WorkspaceRow | undefined> {
  const [row] = await db.select().from(workspace).where(eq(workspace.id, id)).limit(1);
  return row;
}

export async function update(
  db: Executor,
  id: string,
  input: UpdateWorkspaceInput,
): Promise<WorkspaceRow | undefined> {
  const [row] = await db.update(workspace).set(input).where(eq(workspace.id, id)).returning();
  return row;
}

export async function remove(db: Executor, id: string): Promise<void> {
  await db.delete(workspace).where(eq(workspace.id, id));
}
