import { createRoute, z } from '@hono/zod-openapi';
import {
  createRouter,
  deletedSchema,
  envelope,
  errorResponses,
  jsonBody,
  jsonResponse,
} from '../../lib/openapi';
import * as controller from './memberships.controller';
import {
  AcceptedInvitationSchema,
  AddMemberBodySchema,
  CreateInvitationBodySchema,
  InvitationParamsSchema,
  InvitationSchema,
  MemberParamsSchema,
  MemberSchema,
  ReceivedInvitationParamsSchema,
  ReceivedInvitationSchema,
  UpdateMemberRoleBodySchema,
  WorkspaceParamsSchema,
} from './memberships.schema';

const tags = ['Memberships'];

export const listMembersRoute = createRoute({
  method: 'get',
  path: '/workspaces/{workspaceId}/members',
  tags,
  summary: 'List workspace members',
  request: { params: WorkspaceParamsSchema },
  responses: {
    200: jsonResponse(envelope(z.array(MemberSchema)), 'Members'),
    ...errorResponses(404),
  },
});

export const addMemberRoute = createRoute({
  method: 'post',
  path: '/workspaces/{workspaceId}/members',
  tags,
  summary: 'Add an existing user to the workspace (owner or admin)',
  request: { params: WorkspaceParamsSchema, ...jsonBody(AddMemberBodySchema) },
  responses: {
    201: jsonResponse(envelope(MemberSchema), 'Added member'),
    ...errorResponses(403, 404, 409),
  },
});

export const updateMemberRoleRoute = createRoute({
  method: 'patch',
  path: '/workspaces/{workspaceId}/members/{userId}',
  tags,
  summary: "Change a member's role (owner only)",
  request: { params: MemberParamsSchema, ...jsonBody(UpdateMemberRoleBodySchema) },
  responses: {
    200: jsonResponse(envelope(MemberSchema), 'Updated member'),
    ...errorResponses(403, 404, 409),
  },
});

export const removeMemberRoute = createRoute({
  method: 'delete',
  path: '/workspaces/{workspaceId}/members/{userId}',
  tags,
  summary: 'Remove a member, or leave the workspace',
  request: { params: MemberParamsSchema },
  responses: {
    200: jsonResponse(envelope(deletedSchema), 'Removed'),
    ...errorResponses(403, 404, 409),
  },
});

export const listInvitationsRoute = createRoute({
  method: 'get',
  path: '/workspaces/{workspaceId}/invitations',
  tags,
  summary: 'List pending invitations (owner or admin)',
  request: { params: WorkspaceParamsSchema },
  responses: {
    200: jsonResponse(envelope(z.array(InvitationSchema)), 'Pending invitations'),
    ...errorResponses(403, 404),
  },
});

export const createInvitationRoute = createRoute({
  method: 'post',
  path: '/workspaces/{workspaceId}/invitations',
  tags,
  summary: 'Invite someone who is on Begin by their email (owner or admin)',
  request: { params: WorkspaceParamsSchema, ...jsonBody(CreateInvitationBodySchema) },
  responses: {
    201: jsonResponse(envelope(InvitationSchema), 'Created invitation'),
    ...errorResponses(403, 404, 409),
  },
});

export const revokeInvitationRoute = createRoute({
  method: 'delete',
  path: '/workspaces/{workspaceId}/invitations/{invitationId}',
  tags,
  summary: 'Revoke a pending invitation (owner or admin)',
  request: { params: InvitationParamsSchema },
  responses: {
    200: jsonResponse(envelope(deletedSchema), 'Revoked'),
    ...errorResponses(403, 404),
  },
});

export const listReceivedInvitationsRoute = createRoute({
  method: 'get',
  path: '/invitations',
  tags,
  summary: "List invitations waiting for the caller's answer",
  responses: {
    200: jsonResponse(envelope(z.array(ReceivedInvitationSchema)), 'Received invitations'),
    ...errorResponses(),
  },
});

export const acceptInvitationRoute = createRoute({
  method: 'post',
  path: '/invitations/{invitationId}/accept',
  tags,
  summary: 'Accept an invitation and join the workspace (the invited person only)',
  request: { params: ReceivedInvitationParamsSchema },
  responses: {
    200: jsonResponse(envelope(AcceptedInvitationSchema), 'Joined workspace'),
    ...errorResponses(404),
  },
});

export const declineInvitationRoute = createRoute({
  method: 'post',
  path: '/invitations/{invitationId}/decline',
  tags,
  summary: 'Decline an invitation (the invited person only)',
  request: { params: ReceivedInvitationParamsSchema },
  responses: {
    200: jsonResponse(envelope(z.object({ declined: z.literal(true) })), 'Declined'),
    ...errorResponses(404),
  },
});

export const membershipsRouter = createRouter()
  .openapi(listMembersRoute, controller.listMembers)
  .openapi(addMemberRoute, controller.addMember)
  .openapi(updateMemberRoleRoute, controller.updateMemberRole)
  .openapi(removeMemberRoute, controller.removeMember)
  .openapi(listInvitationsRoute, controller.listInvitations)
  .openapi(createInvitationRoute, controller.createInvitation)
  .openapi(revokeInvitationRoute, controller.revokeInvitation)
  .openapi(listReceivedInvitationsRoute, controller.listReceivedInvitations)
  .openapi(acceptInvitationRoute, controller.acceptInvitation)
  .openapi(declineInvitationRoute, controller.declineInvitation);
