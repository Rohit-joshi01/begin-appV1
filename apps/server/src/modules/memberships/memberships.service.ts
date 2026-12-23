import type { Database } from '@begin/db';
import type { AddMemberInput, CreateInvitationInput, WorkspaceRole } from '@begin/validators';
import { requireWorkspaceAccess } from '../../lib/access';
import { generateToken, sha256Hex } from '../../lib/crypto';
import { assertAllowed, conflict, forbidden, notFound, withUniqueConflict } from '../../lib/errors';
import { canChangeMemberRole, canGrantRole, canRemoveMember } from '../../lib/permissions';
import { notify } from '../notifications/notifications.service';
import * as repo from './memberships.repository';
import type { InvitationView, MemberView } from './memberships.types';

export const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export async function listMembers(
  db: Database,
  actorId: string,
  workspaceId: string,
): Promise<MemberView[]> {
  await requireWorkspaceAccess(db, workspaceId, actorId, 'members:view');
  return repo.listMembers(db, workspaceId);
}

export async function addMember(
  db: Database,
  actorId: string,
  workspaceId: string,
  input: AddMemberInput,
): Promise<MemberView> {
  const actorRole = await requireWorkspaceAccess(db, workspaceId, actorId, 'members:add');
  if (!canGrantRole(actorRole, input.role)) throw forbidden('You cannot grant this role');
  if (!(await repo.userExists(db, input.userId))) throw notFound('User');

  await withUniqueConflict('User is already a member of this workspace', () =>
    repo.insertMember(db, workspaceId, input.userId, input.role),
  );
  await notify(db, {
    userId: input.userId,
    type: 'workspace_member_added',
    title: 'You were added to a workspace',
    data: { workspaceId },
  });
  const member = await repo.findMember(db, workspaceId, input.userId);
  if (!member) throw notFound('Member');
  return member;
}

export async function updateMemberRole(
  db: Database,
  actorId: string,
  workspaceId: string,
  targetUserId: string,
  newRole: WorkspaceRole,
): Promise<MemberView> {
  const actorRole = await requireWorkspaceAccess(db, workspaceId, actorId, 'members:view');
  const target = await repo.findMember(db, workspaceId, targetUserId);
  if (!target) throw notFound('Member');

  assertAllowed(
    canChangeMemberRole({
      actorRole,
      targetRole: target.role,
      newRole,
      ownerCount: await repo.countOwners(db, workspaceId),
    }),
  );
  await repo.updateRole(db, workspaceId, targetUserId, newRole);
  return { ...target, role: newRole };
}

/** Removes a member (or lets a member leave) and revokes their project and task access. */
export async function removeMember(
  db: Database,
  actorId: string,
  workspaceId: string,
  targetUserId: string,
): Promise<void> {
  const actorRole = await requireWorkspaceAccess(db, workspaceId, actorId, 'members:view');
  const target = await repo.findMember(db, workspaceId, targetUserId);
  if (!target) throw notFound('Member');

  assertAllowed(
    canRemoveMember({
      actorRole,
      targetRole: target.role,
      isSelf: actorId === targetUserId,
      ownerCount: await repo.countOwners(db, workspaceId),
    }),
  );
  await db.transaction((tx) => repo.removeMemberAndAccess(tx, workspaceId, targetUserId));
}

export async function listInvitations(
  db: Database,
  actorId: string,
  workspaceId: string,
): Promise<InvitationView[]> {
  await requireWorkspaceAccess(db, workspaceId, actorId, 'invitations:manage');
  return repo.listPendingInvitations(db, workspaceId);
}

export async function createInvitation(
  db: Database,
  actorId: string,
  workspaceId: string,
  input: CreateInvitationInput,
  now = new Date(),
): Promise<InvitationView & { token: string }> {
  const actorRole = await requireWorkspaceAccess(db, workspaceId, actorId, 'invitations:manage');
  if (!canGrantRole(actorRole, input.role)) throw forbidden('You cannot grant this role');

  const existingUser = await repo.findUserByEmail(db, input.email);
  if (existingUser && (await repo.findMember(db, workspaceId, existingUser.id))) {
    throw conflict('User is already a member of this workspace');
  }

  const token = generateToken();
  const invitation = await db.transaction(async (tx) => {
    await repo.expireStaleInvitation(tx, workspaceId, input.email, now);
    return withUniqueConflict('A pending invitation already exists for this email', async () =>
      repo.insertInvitation(tx, {
        workspaceId,
        email: input.email,
        role: input.role,
        tokenHash: await sha256Hex(token),
        invitedById: actorId,
        expiresAt: new Date(now.getTime() + INVITATION_TTL_MS),
      }),
    );
  });

  if (existingUser) {
    await notify(db, {
      userId: existingUser.id,
      type: 'workspace_invitation',
      title: 'You were invited to a workspace',
      data: { workspaceId, invitationId: invitation.id },
    });
  }
  return { ...invitation, token };
}

export async function revokeInvitation(
  db: Database,
  actorId: string,
  workspaceId: string,
  invitationId: string,
): Promise<void> {
  await requireWorkspaceAccess(db, workspaceId, actorId, 'invitations:manage');
  if (!(await repo.revokeInvitation(db, workspaceId, invitationId))) {
    throw notFound('Invitation');
  }
}

/**
 * Accepts an invitation. The token proves the invite was received, and the signed-in user's
 * email must match the invited address. Unknown, used, revoked and expired tokens all
 * return the same 404.
 */
export async function acceptInvitation(
  db: Database,
  actor: { id: string; email: string },
  token: string,
  now = new Date(),
): Promise<{ workspaceId: string; role: WorkspaceRole }> {
  const invitation = await repo.findPendingByTokenHash(db, await sha256Hex(token));
  if (!invitation || invitation.expiresAt <= now) throw notFound('Invitation');
  if (invitation.email !== actor.email.toLowerCase()) {
    throw forbidden('This invitation was sent to a different email address');
  }

  const existing = await repo.findMember(db, invitation.workspaceId, actor.id);
  await db.transaction(async (tx) => {
    if (!existing) await repo.insertMember(tx, invitation.workspaceId, actor.id, invitation.role);
    await repo.markAccepted(tx, invitation.id);
  });
  return { workspaceId: invitation.workspaceId, role: existing?.role ?? invitation.role };
}
