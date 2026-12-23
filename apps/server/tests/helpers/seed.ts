import {
  project,
  projectMember,
  task,
  taskAssignee,
  user,
  workspace,
  workspaceMember,
  type Database,
} from '@begin/db';

/** Inserts a user row directly (bypassing Better Auth) for repository-level tests. */
export async function insertUser(db: Database, name = 'Test User') {
  const id = crypto.randomUUID();
  await db.insert(user).values({ id, name, email: `${id}@example.com` });
  return id;
}

export async function insertWorkspaceWith(
  db: Database,
  ownerId: string,
  slug: string = crypto.randomUUID(),
) {
  const [ws] = await db
    .insert(workspace)
    .values({ name: 'WS', slug, createdById: ownerId })
    .returning();
  await db.insert(workspaceMember).values({ workspaceId: ws!.id, userId: ownerId, role: 'owner' });
  return ws!.id;
}

export async function insertProjectWith(db: Database, workspaceId: string, managerId: string) {
  const [p] = await db
    .insert(project)
    .values({ workspaceId, name: `P ${crypto.randomUUID()}`, createdById: managerId })
    .returning();
  await db.insert(projectMember).values({ projectId: p!.id, userId: managerId, role: 'manager' });
  return p!.id;
}

export async function insertTaskWith(db: Database, projectId: string, assigneeId?: string) {
  const [t] = await db.insert(task).values({ projectId, title: 'T' }).returning();
  if (assigneeId) await db.insert(taskAssignee).values({ taskId: t!.id, userId: assigneeId });
  return t!.id;
}
