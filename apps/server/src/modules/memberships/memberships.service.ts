import type { Database, Executor } from '@begin/db';
import type { AddMemberInput, CreateInvitationInput, WorkspaceRole } from '@begin/validators';
import { requireWorkspaceAccess } from '../../lib/access';
import {
  assertAllowed,
  conflict,
  forbidden,
  notFound,
  validationError,
  withUniqueConflict,
} from '../../lib/errors';
import { canChangeMemberRole, canGrantRole, canRemoveMember } from '../../lib/permissions';
import { markInvitationRead, notify } from '../notifications/notifications.service';
import { isBlockedEitherWay } from '../safety/safety.service';
import * as repo from './memberships.repository';
import type { InvitationView, MemberView, ReceivedInvitationView } from './memberships.types';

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

/**
 * Asks someone who is already on Begin to join. They find the request in their own account and
 * answer it there, so the inviter has nothing to pass on.
 */
export async function createInvitation(
  db: Database,
  actorId: string,
  workspaceId: string,
  input: CreateInvitationInput,
  now = new Date(),
): Promise<InvitationView> {
  const actorRole = await requireWorkspaceAccess(db, workspaceId, actorId, 'invitations:manage');
  if (!canGrantRole(actorRole, input.role)) throw forbidden('You cannot grant this role');

  const invitee = await repo.findUserByEmail(db, input.email);
  // Someone who blocked the inviter (or the other way round) looks like someone who isn't here.
  if (!invitee || (await isBlockedEitherWay(db, actorId, invitee.id))) {
    const message = 'Nobody on Begin uses this email. Ask them to join first, then invite them.';
    throw validationError(message, [{ path: 'email', message }]);
  }
  if (await repo.findMember(db, workspaceId, invitee.id)) {
    throw conflict('They are already on the team');
  }

  const invitation = await db.transaction(async (tx) => {
    await repo.expireStaleInvitation(tx, workspaceId, input.email, now);
    return withUniqueConflict("They are already invited and haven't answered yet", () =>
      repo.insertInvitation(tx, {
        workspaceId,
        email: input.email,
        role: input.role,
        invitedById: actorId,
        expiresAt: new Date(now.getTime() + INVITATION_TTL_MS),
      }),
    );
  });

  const [received] = await repo.listReceivedInvitations(db, input.email, now, invitation.id);
  if (received) {
    await notify(db, {
      userId: invitee.id,
      type: 'workspace_invitation',
      title: `${received.invitedBy?.name ?? 'Someone'} invited you to join ${received.workspaceName}`,
      data: { workspaceId, invitationId: invitation.id },
    });
  }
  return invitation;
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

interface Invitee {
  id: string;
  email: string;
}

/** Invitations waiting for the caller's answer. */
export function listReceivedInvitations(
  db: Database,
  actor: Invitee,
  now = new Date(),
): Promise<ReceivedInvitationView[]> {
  return repo.listReceivedInvitations(db, actor.email.toLowerCase(), now);
}

/**
 * The caller's own open invitation. Someone else's, and those that were answered, withdrawn or
 * have expired, all give the same 404.
 */
async function requireReceived(tx: Executor, actor: Invitee, invitationId: string, now: Date) {
  const email = actor.email.toLowerCase();
  const [invitation] = await repo.listReceivedInvitations(tx, email, now, invitationId);
  if (!invitation) throw notFound('Invitation');
  return invitation;
}

/** Joins the team. Someone who is on it by now keeps the role they have. */
export async function acceptInvitation(
  db: Database,
  actor: Invitee,
  invitationId: string,
  now = new Date(),
): Promise<{ workspaceId: string; role: WorkspaceRole }> {
  return db.transaction(async (tx) => {
    const { workspaceId, role } = await requireReceived(tx, actor, invitationId, now);
    const existing = await repo.findMember(tx, workspaceId, actor.id);
    if (!existing) await repo.insertMember(tx, workspaceId, actor.id, role);
    await repo.answerInvitation(tx, invitationId, 'accepted');
    await markInvitationRead(tx, actor.id, invitationId);
    return { workspaceId, role: existing?.role ?? role };
  });
}

export async function declineInvitation(
  db: Database,
  actor: Invitee,
  invitationId: string,
  now = new Date(),
): Promise<void> {
  await db.transaction(async (tx) => {
    await requireReceived(tx, actor, invitationId, now);
    await repo.answerInvitation(tx, invitationId, 'declined');
    await markInvitationRead(tx, actor.id, invitationId);
  });
}
