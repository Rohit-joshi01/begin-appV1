import {
  project,
  projectMember,
  task,
  taskAssignee,
  user,
  workspaceInvitation,
  workspaceMember,
  type Executor,
} from '@begin/db';
import type { WorkspaceRole } from '@begin/validators';
import { and, asc, count, desc, eq, inArray } from 'drizzle-orm';
import type { InvitationRow, InvitationView, MemberView } from './memberships.types';

const memberColumns = {
  userId: workspaceMember.userId,
  name: user.name,
  email: user.email,
  image: user.image,
  role: workspaceMember.role,
  joinedAt: workspaceMember.joinedAt,
};

export function listMembers(db: Executor, workspaceId: string): Promise<MemberView[]> {
  return db
    .select(memberColumns)
    .from(workspaceMember)
    .innerJoin(user, eq(user.id, workspaceMember.userId))
    .where(eq(workspaceMember.workspaceId, workspaceId))
    .orderBy(asc(workspaceMember.joinedAt), asc(user.name));
}

export async function findMember(
  db: Executor,
  workspaceId: string,
  userId: string,
): Promise<MemberView | undefined> {
  const [row] = await db
    .select(memberColumns)
    .from(workspaceMember)
    .innerJoin(user, eq(user.id, workspaceMember.userId))
    .where(and(eq(workspaceMember.workspaceId, workspaceId), eq(workspaceMember.userId, userId)))
    .limit(1);
  return row;
}

export async function countOwners(db: Executor, workspaceId: string): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(workspaceMember)
    .where(and(eq(workspaceMember.workspaceId, workspaceId), eq(workspaceMember.role, 'owner')));
  return row?.n ?? 0;
}

export async function insertMember(
  db: Executor,
  workspaceId: string,
  userId: string,
  role: WorkspaceRole,
): Promise<void> {
  await db.insert(workspaceMember).values({ workspaceId, userId, role });
}

export async function updateRole(
  db: Executor,
  workspaceId: string,
  userId: string,
  role: WorkspaceRole,
): Promise<void> {
  await db
    .update(workspaceMember)
    .set({ role })
    .where(and(eq(workspaceMember.workspaceId, workspaceId), eq(workspaceMember.userId, userId)));
}

/**
 * Removes a member and everything that granted them access inside the workspace:
 * project memberships and task assignments. Run inside a transaction.
 */
export async function removeMemberAndAccess(
  db: Executor,
  workspaceId: string,
  userId: string,
): Promise<void> {
  const projectIds = db
    .select({ id: project.id })
    .from(project)
    .where(eq(project.workspaceId, workspaceId));
  const taskIds = db.select({ id: task.id }).from(task).where(inArray(task.projectId, projectIds));

  await db
    .delete(taskAssignee)
    .where(and(eq(taskAssignee.userId, userId), inArray(taskAssignee.taskId, taskIds)));
  await db
    .delete(projectMember)
    .where(and(eq(projectMember.userId, userId), inArray(projectMember.projectId, projectIds)));
  await db
    .delete(workspaceMember)
    .where(and(eq(workspaceMember.workspaceId, workspaceId), eq(workspaceMember.userId, userId)));
}

export async function findUserByEmail(db: Executor, email: string) {
  const [row] = await db.select({ id: user.id }).from(user).where(eq(user.email, email)).limit(1);
  return row;
}

export async function userExists(db: Executor, userId: string): Promise<boolean> {
  const [row] = await db.select({ id: user.id }).from(user).where(eq(user.id, userId)).limit(1);
  return Boolean(row);
}

const invitationColumns = {
  id: workspaceInvitation.id,
  workspaceId: workspaceInvitation.workspaceId,
  email: workspaceInvitation.email,
  role: workspaceInvitation.role,
  status: workspaceInvitation.status,
  invitedById: workspaceInvitation.invitedById,
  expiresAt: workspaceInvitation.expiresAt,
  createdAt: workspaceInvitation.createdAt,
};

export function listPendingInvitations(
  db: Executor,
  workspaceId: string,
): Promise<InvitationView[]> {
  return db
    .select(invitationColumns)
    .from(workspaceInvitation)
    .where(
      and(
        eq(workspaceInvitation.workspaceId, workspaceId),
        eq(workspaceInvitation.status, 'pending'),
      ),
    )
    .orderBy(desc(workspaceInvitation.createdAt));
}

export async function insertInvitation(
  db: Executor,
  values: {
    workspaceId: string;
    email: string;
    role: WorkspaceRole;
    tokenHash: string;
    invitedById: string;
    expiresAt: Date;
  },
): Promise<InvitationView> {
  const [row] = await db.insert(workspaceInvitation).values(values).returning(invitationColumns);
  if (!row) throw new Error('Invitation insert returned no row');
  return row;
}

/** Marks any expired pending invitation for this address as revoked, freeing the slot. */
export async function expireStaleInvitation(
  db: Executor,
  workspaceId: string,
  email: string,
  now: Date,
): Promise<void> {
  const [existing] = await db
    .select({ id: workspaceInvitation.id, expiresAt: workspaceInvitation.expiresAt })
    .from(workspaceInvitation)
    .where(
      and(
        eq(workspaceInvitation.workspaceId, workspaceId),
        eq(workspaceInvitation.email, email),
        eq(workspaceInvitation.status, 'pending'),
      ),
    )
    .limit(1);
  if (existing && existing.expiresAt <= now) {
    await db
      .update(workspaceInvitation)
      .set({ status: 'revoked' })
      .where(eq(workspaceInvitation.id, existing.id));
  }
}

/** Scoped by workspace so an invitation id from another workspace never matches. */
export async function revokeInvitation(
  db: Executor,
  workspaceId: string,
  invitationId: string,
): Promise<boolean> {
  const rows = await db
    .update(workspaceInvitation)
    .set({ status: 'revoked' })
    .where(
      and(
        eq(workspaceInvitation.id, invitationId),
        eq(workspaceInvitation.workspaceId, workspaceId),
        eq(workspaceInvitation.status, 'pending'),
      ),
    )
    .returning({ id: workspaceInvitation.id });
  return rows.length > 0;
}

export async function findPendingByTokenHash(
  db: Executor,
  tokenHash: string,
): Promise<InvitationRow | undefined> {
  const [row] = await db
    .select()
    .from(workspaceInvitation)
    .where(
      and(eq(workspaceInvitation.tokenHash, tokenHash), eq(workspaceInvitation.status, 'pending')),
    )
    .limit(1);
  return row;
}

export async function markAccepted(db: Executor, invitationId: string): Promise<void> {
  await db
    .update(workspaceInvitation)
    .set({ status: 'accepted', acceptedAt: new Date() })
    .where(eq(workspaceInvitation.id, invitationId));
}
