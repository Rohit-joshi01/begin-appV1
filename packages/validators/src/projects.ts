import { z } from 'zod';
import {
  descriptionSchema,
  idSchema,
  nameSchema,
  paginationQuerySchema,
  requireAtLeastOneField,
  searchQuerySchema,
  sortOrderSchema,
} from './common';
import { PROJECT_ROLES, PROJECT_STATUSES, PROJECT_VISIBILITIES } from './enums';

export const createProjectSchema = z.object({
  name: nameSchema,
  description: descriptionSchema.nullable().optional(),
  status: z.enum(PROJECT_STATUSES).optional(),
  visibility: z.enum(PROJECT_VISIBILITIES).optional(),
  categoryId: idSchema.nullable().optional(),
});
export type CreateProjectInput = z.infer<typeof createProjectSchema>;

export const updateProjectSchema = requireAtLeastOneField(
  z.object({
    name: nameSchema.optional(),
    description: descriptionSchema.nullable().optional(),
    status: z.enum(PROJECT_STATUSES).optional(),
    visibility: z.enum(PROJECT_VISIBILITIES).optional(),
    categoryId: idSchema.nullable().optional(),
  }),
);
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;

export const listProjectsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(PROJECT_STATUSES).optional(),
  categoryId: idSchema.optional(),
  q: searchQuerySchema.optional(),
  sort: z.enum(['name', 'createdAt', 'updatedAt']).default('createdAt'),
  order: sortOrderSchema,
});
export type ListProjectsQuery = z.infer<typeof listProjectsQuerySchema>;

export const addProjectMemberSchema = z.object({
  userId: idSchema,
  role: z.enum(PROJECT_ROLES).default('member'),
});
export type AddProjectMemberInput = z.infer<typeof addProjectMemberSchema>;

export const updateProjectMemberSchema = z.object({ role: z.enum(PROJECT_ROLES) });
export type UpdateProjectMemberInput = z.infer<typeof updateProjectMemberSchema>;

export const createProjectCategorySchema = z.object({
  name: z.string().trim().min(1).max(50),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex colour such as #1f6feb')
    .nullable()
    .optional(),
});
export type CreateProjectCategoryInput = z.infer<typeof createProjectCategorySchema>;
