import { z } from 'zod';
import { idSchema } from './common';
import { WORKSPACE_ROLES } from './enums';

/** Roles that can be granted directly; ownership is granted through a role update. */
export const assignableRoleSchema = z.enum(['admin', 'member']);

export const addMemberSchema = z.object({
  userId: idSchema,
  role: assignableRoleSchema.default('member'),
});
export type AddMemberInput = z.infer<typeof addMemberSchema>;

export const updateMemberRoleSchema = z.object({ role: z.enum(WORKSPACE_ROLES) });
export type UpdateMemberRoleInput = z.infer<typeof updateMemberRoleSchema>;

export const createInvitationSchema = z.object({
  // Normalise first, then validate, so pasted addresses with spaces or capitals are accepted.
  email: z.string().trim().toLowerCase().max(254).check(z.email()),
  role: assignableRoleSchema.default('member'),
});
export type CreateInvitationInput = z.infer<typeof createInvitationSchema>;

export const acceptInvitationSchema = z.object({
  token: z.string().min(32).max(128),
});
export type AcceptInvitationInput = z.infer<typeof acceptInvitationSchema>;
