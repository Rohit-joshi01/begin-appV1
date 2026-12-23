import { z } from '@hono/zod-openapi';
import {
  acceptInvitationSchema,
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

export const CreatedInvitationSchema = InvitationSchema.extend({
  token: z.string().openapi({
    description: 'Returned only once. Share it with the invitee; only its hash is stored.',
  }),
}).openapi('CreatedWorkspaceInvitation');

export const AcceptedInvitationSchema = z
  .object({ workspaceId: z.string(), role: z.enum(WORKSPACE_ROLES) })
  .openapi('AcceptedInvitation');

export const AddMemberBodySchema = addMemberSchema.openapi('AddMemberBody');
export const UpdateMemberRoleBodySchema = updateMemberRoleSchema.openapi('UpdateMemberRoleBody');
export const CreateInvitationBodySchema = createInvitationSchema.openapi('CreateInvitationBody');
export const AcceptInvitationBodySchema = acceptInvitationSchema.openapi('AcceptInvitationBody');

export const WorkspaceParamsSchema = z.object({ workspaceId: uuidParam('workspaceId') });
export const MemberParamsSchema = WorkspaceParamsSchema.extend({ userId: uuidParam('userId') });
export const InvitationParamsSchema = WorkspaceParamsSchema.extend({
  invitationId: uuidParam('invitationId'),
});
