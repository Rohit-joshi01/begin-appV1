import { createRoute, z } from '@hono/zod-openapi';
import {
  createRouter,
  deletedSchema,
  envelope,
  errorResponses,
  jsonBody,
  jsonResponse,
} from '../../lib/openapi';
import { rateLimit } from '../../middleware/rate-limit';
import * as controller from './memberships.controller';
import {
  AcceptedInvitationSchema,
  AcceptInvitationBodySchema,
  AddMemberBodySchema,
  CreatedInvitationSchema,
  CreateInvitationBodySchema,
  InvitationParamsSchema,
  InvitationSchema,
  MemberParamsSchema,
  MemberSchema,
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
  summary: 'Invite someone by email (owner or admin)',
  request: { params: WorkspaceParamsSchema, ...jsonBody(CreateInvitationBodySchema) },
  responses: {
    201: jsonResponse(envelope(CreatedInvitationSchema), 'Created invitation'),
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

export const acceptInvitationRoute = createRoute({
  method: 'post',
  path: '/invitations/accept',
  tags,
  summary: 'Accept an invitation with its token',
  middleware: [rateLimit] as const,
  request: jsonBody(AcceptInvitationBodySchema),
  responses: {
    200: jsonResponse(envelope(AcceptedInvitationSchema), 'Joined workspace'),
    ...errorResponses(403, 404, 429),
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
  .openapi(acceptInvitationRoute, controller.acceptInvitation);
