import { z } from 'zod';
import { descriptionSchema, nameSchema, requireAtLeastOneField, slugSchema } from './common';

export const createWorkspaceSchema = z.object({
  name: nameSchema,
  slug: slugSchema.optional(),
  description: descriptionSchema.nullable().optional(),
});
export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;

export const updateWorkspaceSchema = requireAtLeastOneField(
  z.object({
    name: nameSchema.optional(),
    slug: slugSchema.optional(),
    description: descriptionSchema.nullable().optional(),
  }),
);
export type UpdateWorkspaceInput = z.infer<typeof updateWorkspaceSchema>;
