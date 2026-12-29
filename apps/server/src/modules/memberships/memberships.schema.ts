import { z } from '@hono/zod-openapi';
import {
  addMemberSchema,
  createInvitationSchema,
  INVITATION_STATUSES,
  updateMemberRoleSchema,
  WORKSPACE_ROLES,
} from '@begin/validators';
import { uuidParam } from '../../lib/openapi';

export const MemberSchema = z
  .object({
    userId: z.string(),
    name: z.string(),
    email: z.string(),
    image: z.string().nullable(),
    role: z.enum(WORKSPACE_ROLES),
    joinedAt: z.string(),
  })
  .openapi('WorkspaceMember');

export const InvitationSchema = z
  .object({
    id: z.string(),
    workspaceId: z.string(),
    email: z.string(),
    role: z.enum(WORKSPACE_ROLES),
    status: z.enum(INVITATION_STATUSES),
    invitedById: z.string().nullable(),
    expiresAt: z.string(),
    createdAt: z.string(),
  })
  .openapi('WorkspaceInvitation');

export const ReceivedInvitationSchema = z
  .object({
    id: z.string(),
    workspaceId: z.string(),
    workspaceName: z.string(),
    invitedBy: z.object({ userId: z.string(), name: z.string() }).nullable(),
    role: z.enum(WORKSPACE_ROLES),
    expiresAt: z.string(),
    createdAt: z.string(),
  })
  .openapi('ReceivedInvitation');

export const AcceptedInvitationSchema = z
  .object({ workspaceId: z.string(), role: z.enum(WORKSPACE_ROLES) })
  .openapi('AcceptedInvitation');

export const AddMemberBodySchema = addMemberSchema.openapi('AddMemberBody');
export const UpdateMemberRoleBodySchema = updateMemberRoleSchema.openapi('UpdateMemberRoleBody');
export const CreateInvitationBodySchema = createInvitationSchema.openapi('CreateInvitationBody');

export const WorkspaceParamsSchema = z.object({ workspaceId: uuidParam('workspaceId') });
export const MemberParamsSchema = WorkspaceParamsSchema.extend({ userId: uuidParam('userId') });
export const InvitationParamsSchema = WorkspaceParamsSchema.extend({
  invitationId: uuidParam('invitationId'),
});
export const ReceivedInvitationParamsSchema = z.object({
  invitationId: uuidParam('invitationId'),
});
