import { createRoute } from '@hono/zod-openapi';
import {
  createRouter,
  deletedSchema,
  envelope,
  errorResponses,
  jsonBody,
  jsonResponse,
  pagedEnvelope,
} from '../../lib/openapi';
import * as controller from './workspaces.controller';
import {
  CreateWorkspaceBodySchema,
  ListWorkspacesQuery,
  UpdateWorkspaceBodySchema,
  WorkspaceIdParamsSchema,
  WorkspaceSchema,
} from './workspaces.schema';

const tags = ['Workspaces'];

export const createWorkspaceRoute = createRoute({
  method: 'post',
  path: '/workspaces',
  tags,
  summary: 'Create a workspace (the caller becomes its owner)',
  request: jsonBody(CreateWorkspaceBodySchema),
  responses: {
    201: jsonResponse(envelope(WorkspaceSchema), 'Created workspace'),
    ...errorResponses(409),
  },
});

export const listWorkspacesRoute = createRoute({
  method: 'get',
  path: '/workspaces',
  tags,
  summary: 'List workspaces the caller belongs to',
  request: { query: ListWorkspacesQuery },
  responses: {
    200: jsonResponse(pagedEnvelope(WorkspaceSchema), 'Workspaces'),
    ...errorResponses(),
  },
});

export const getWorkspaceRoute = createRoute({
  method: 'get',
  path: '/workspaces/{workspaceId}',
  tags,
  summary: 'Get a workspace',
  request: { params: WorkspaceIdParamsSchema },
  responses: {
    200: jsonResponse(envelope(WorkspaceSchema), 'Workspace'),
    ...errorResponses(404),
  },
});

export const updateWorkspaceRoute = createRoute({
  method: 'patch',
  path: '/workspaces/{workspaceId}',
  tags,
  summary: 'Update a workspace (owner or admin)',
  request: { params: WorkspaceIdParamsSchema, ...jsonBody(UpdateWorkspaceBodySchema) },
  responses: {
    200: jsonResponse(envelope(WorkspaceSchema), 'Updated workspace'),
    ...errorResponses(403, 404, 409),
  },
});

export const deleteWorkspaceRoute = createRoute({
  method: 'delete',
  path: '/workspaces/{workspaceId}',
  tags,
  summary: 'Delete a workspace and everything in it (owner only)',
  request: { params: WorkspaceIdParamsSchema },
  responses: {
    200: jsonResponse(envelope(deletedSchema), 'Deleted'),
    ...errorResponses(403, 404),
  },
});

export const workspacesRouter = createRouter()
  .openapi(createWorkspaceRoute, controller.create)
  .openapi(listWorkspacesRoute, controller.list)
  .openapi(getWorkspaceRoute, controller.get)
  .openapi(updateWorkspaceRoute, controller.update)
  .openapi(deleteWorkspaceRoute, controller.remove);
