import type { RouteHandler } from '@hono/zod-openapi';
import { announceAcceptedRequests } from '../../lib/broadcast';
import { currentUser, type AppContext, type AppEnv } from '../../lib/context';
import { deleted, ok } from '../../lib/openapi';
import type {
  acceptInvitationRoute,
  addMemberRoute,
  createInvitationRoute,
  declineInvitationRoute,
  listInvitationsRoute,
  listMembersRoute,
  listReceivedInvitationsRoute,
  removeMemberRoute,
  revokeInvitationRoute,
  updateMemberRoleRoute,
} from './memberships.routes';
import { acceptRequestsBetween } from '../messaging/messaging.service';
import { workspaceMemberIds } from '../messaging/messaging.repository';
import * as service from './memberships.service';

export const listMembers: RouteHandler<typeof listMembersRoute, AppEnv> = async (c) => {
  const { workspaceId } = c.req.valid('param');
  return c.json(ok(await service.listMembers(c.var.db, currentUser(c).id, workspaceId)), 200);
};

/**
 * Teammates message each other directly: when someone joins a team, pending message requests
 * between them and its members move to Direct.
 */
async function acceptTeamRequests(c: AppContext, userId: string, workspaceId: string) {
  const team = await workspaceMemberIds(c.var.db, workspaceId);
  await announceAcceptedRequests(c, await acceptRequestsBetween(c.var.db, userId, team));
}

export const addMember: RouteHandler<typeof addMemberRoute, AppEnv> = async (c) => {
  const { workspaceId } = c.req.valid('param');
  const member = await service.addMember(
    c.var.db,
    currentUser(c).id,
    workspaceId,
    c.req.valid('json'),
  );
  await acceptTeamRequests(c, c.req.valid('json').userId, workspaceId);
  return c.json(ok(member), 201);
};

export const updateMemberRole: RouteHandler<typeof updateMemberRoleRoute, AppEnv> = async (c) => {
  const { workspaceId, userId } = c.req.valid('param');
  const member = await service.updateMemberRole(
    c.var.db,
    currentUser(c).id,
    workspaceId,
    userId,
    c.req.valid('json').role,
  );
  return c.json(ok(member), 200);
};

export const removeMember: RouteHandler<typeof removeMemberRoute, AppEnv> = async (c) => {
  const { workspaceId, userId } = c.req.valid('param');
  await service.removeMember(c.var.db, currentUser(c).id, workspaceId, userId);
  return c.json(deleted(), 200);
};

export const listInvitations: RouteHandler<typeof listInvitationsRoute, AppEnv> = async (c) => {
  const { workspaceId } = c.req.valid('param');
  return c.json(ok(await service.listInvitations(c.var.db, currentUser(c).id, workspaceId)), 200);
};

export const createInvitation: RouteHandler<typeof createInvitationRoute, AppEnv> = async (c) => {
  const { workspaceId } = c.req.valid('param');
  const invitation = await service.createInvitation(
    c.var.db,
    currentUser(c).id,
    workspaceId,
    c.req.valid('json'),
  );
  return c.json(ok(invitation), 201);
};

export const revokeInvitation: RouteHandler<typeof revokeInvitationRoute, AppEnv> = async (c) => {
  const { workspaceId, invitationId } = c.req.valid('param');
  await service.revokeInvitation(c.var.db, currentUser(c).id, workspaceId, invitationId);
  return c.json(deleted(), 200);
};

export const listReceivedInvitations: RouteHandler<
  typeof listReceivedInvitationsRoute,
  AppEnv
> = async (c) => c.json(ok(await service.listReceivedInvitations(c.var.db, currentUser(c))), 200);

export const acceptInvitation: RouteHandler<typeof acceptInvitationRoute, AppEnv> = async (c) => {
  const user = currentUser(c);
  const { invitationId } = c.req.valid('param');
  const result = await service.acceptInvitation(c.var.db, user, invitationId);
  await acceptTeamRequests(c, user.id, result.workspaceId);
  return c.json(ok(result), 200);
};

export const declineInvitation: RouteHandler<typeof declineInvitationRoute, AppEnv> = async (c) => {
  const { invitationId } = c.req.valid('param');
  await service.declineInvitation(c.var.db, currentUser(c), invitationId);
  return c.json(ok({ declined: true as const }), 200);
};
