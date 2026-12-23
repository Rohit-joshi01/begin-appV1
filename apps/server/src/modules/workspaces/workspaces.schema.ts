import { z } from '@hono/zod-openapi';
import {
  createWorkspaceSchema,
  paginationQuerySchema,
  updateWorkspaceSchema,
  WORKSPACE_ROLES,
} from '@begin/validators';
import { uuidParam } from '../../lib/openapi';

export const WorkspaceSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    slug: z.string(),
    description: z.string().nullable(),
    createdById: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
    role: z.enum(WORKSPACE_ROLES).openapi({ description: "The caller's role" }),
  })
  .openapi('Workspace');

export const CreateWorkspaceBodySchema = createWorkspaceSchema.openapi('CreateWorkspaceBody');
export const UpdateWorkspaceBodySchema = updateWorkspaceSchema.openapi('UpdateWorkspaceBody');
export const ListWorkspacesQuery = paginationQuerySchema;
export const WorkspaceIdParamsSchema = z.object({ workspaceId: uuidParam('workspaceId') });
