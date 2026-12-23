import { z } from '@hono/zod-openapi';
import {
  addProjectMemberSchema,
  createProjectCategorySchema,
  createProjectSchema,
  listProjectsQuerySchema,
  PROJECT_ROLES,
  PROJECT_STATUSES,
  PROJECT_VISIBILITIES,
  updateProjectMemberSchema,
  updateProjectSchema,
} from '@begin/validators';
import { uuidParam } from '../../lib/openapi';

export const ProjectSchema = z
  .object({
    id: z.string(),
    workspaceId: z.string(),
    categoryId: z.string().nullable(),
    name: z.string(),
    description: z.string().nullable(),
    status: z.enum(PROJECT_STATUSES),
    visibility: z.enum(PROJECT_VISIBILITIES),
    createdById: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .openapi('Project');

export const ProjectMemberSchema = z
  .object({
    userId: z.string(),
    name: z.string(),
    image: z.string().nullable(),
    role: z.enum(PROJECT_ROLES),
    addedAt: z.string(),
  })
  .openapi('ProjectMember');

export const ProjectCategorySchema = z
  .object({
    id: z.string(),
    workspaceId: z.string(),
    name: z.string(),
    color: z.string().nullable(),
    createdAt: z.string(),
  })
  .openapi('ProjectCategory');

export const CreateProjectBodySchema = createProjectSchema.openapi('CreateProjectBody');
export const UpdateProjectBodySchema = updateProjectSchema.openapi('UpdateProjectBody');
export const ListProjectsQuery = listProjectsQuerySchema;
export const AddProjectMemberBodySchema = addProjectMemberSchema.openapi('AddProjectMemberBody');
export const UpdateProjectMemberBodySchema =
  updateProjectMemberSchema.openapi('UpdateProjectMemberBody');
export const CreateCategoryBodySchema = createProjectCategorySchema.openapi(
  'CreateProjectCategoryBody',
);

export const WorkspaceParamsSchema = z.object({ workspaceId: uuidParam('workspaceId') });
export const ProjectParamsSchema = z.object({ projectId: uuidParam('projectId') });
export const ProjectMemberParamsSchema = ProjectParamsSchema.extend({
  userId: uuidParam('userId'),
});
export const CategoryParamsSchema = WorkspaceParamsSchema.extend({
  categoryId: uuidParam('categoryId'),
});
