import { createRoute, z } from '@hono/zod-openapi';
import {
  createRouter,
  deletedSchema,
  envelope,
  errorResponses,
  jsonBody,
  jsonResponse,
  pagedEnvelope,
} from '../../lib/openapi';
import * as controller from './projects.controller';
import {
  AddProjectMemberBodySchema,
  CategoryParamsSchema,
  CreateCategoryBodySchema,
  CreateProjectBodySchema,
  ListProjectsQuery,
  ProjectCategorySchema,
  ProjectMemberParamsSchema,
  ProjectMemberSchema,
  ProjectParamsSchema,
  ProjectSchema,
  UpdateProjectBodySchema,
  UpdateProjectMemberBodySchema,
  WorkspaceParamsSchema,
} from './projects.schema';

const tags = ['Projects'];

export const createProjectRoute = createRoute({
  method: 'post',
  path: '/workspaces/{workspaceId}/projects',
  tags,
  summary: 'Create a project (the creator becomes its manager)',
  request: { params: WorkspaceParamsSchema, ...jsonBody(CreateProjectBodySchema) },
  responses: {
    201: jsonResponse(envelope(ProjectSchema), 'Created project'),
    ...errorResponses(404, 409),
  },
});

export const listProjectsRoute = createRoute({
  method: 'get',
  path: '/workspaces/{workspaceId}/projects',
  tags,
  summary: 'List projects visible to the caller, with filtering, search and sorting',
  request: { params: WorkspaceParamsSchema, query: ListProjectsQuery },
  responses: {
    200: jsonResponse(pagedEnvelope(ProjectSchema), 'Projects'),
    ...errorResponses(404),
  },
});

export const getProjectRoute = createRoute({
  method: 'get',
  path: '/projects/{projectId}',
  tags,
  summary: 'Get a project',
  request: { params: ProjectParamsSchema },
  responses: {
    200: jsonResponse(envelope(ProjectSchema), 'Project'),
    ...errorResponses(404),
  },
});

export const updateProjectRoute = createRoute({
  method: 'patch',
  path: '/projects/{projectId}',
  tags,
  summary: 'Update a project (project manager or workspace owner/admin)',
  request: { params: ProjectParamsSchema, ...jsonBody(UpdateProjectBodySchema) },
  responses: {
    200: jsonResponse(envelope(ProjectSchema), 'Updated project'),
    ...errorResponses(403, 404, 409),
  },
});

export const deleteProjectRoute = createRoute({
  method: 'delete',
  path: '/projects/{projectId}',
  tags,
  summary: 'Delete a project and its tasks and milestones',
  request: { params: ProjectParamsSchema },
  responses: {
    200: jsonResponse(envelope(deletedSchema), 'Deleted'),
    ...errorResponses(403, 404),
  },
});

export const listProjectMembersRoute = createRoute({
  method: 'get',
  path: '/projects/{projectId}/members',
  tags,
  summary: 'List project members',
  request: { params: ProjectParamsSchema },
  responses: {
    200: jsonResponse(envelope(z.array(ProjectMemberSchema)), 'Project members'),
    ...errorResponses(404),
  },
});

export const addProjectMemberRoute = createRoute({
  method: 'post',
  path: '/projects/{projectId}/members',
  tags,
  summary: 'Add a workspace member to the project',
  request: { params: ProjectParamsSchema, ...jsonBody(AddProjectMemberBodySchema) },
  responses: {
    201: jsonResponse(envelope(ProjectMemberSchema), 'Added'),
    ...errorResponses(403, 404, 409),
  },
});

export const updateProjectMemberRoute = createRoute({
  method: 'patch',
  path: '/projects/{projectId}/members/{userId}',
  tags,
  summary: "Change a project member's role",
  request: { params: ProjectMemberParamsSchema, ...jsonBody(UpdateProjectMemberBodySchema) },
  responses: {
    200: jsonResponse(envelope(ProjectMemberSchema), 'Updated'),
    ...errorResponses(403, 404),
  },
});

export const removeProjectMemberRoute = createRoute({
  method: 'delete',
  path: '/projects/{projectId}/members/{userId}',
  tags,
  summary: 'Remove a project member',
  request: { params: ProjectMemberParamsSchema },
  responses: {
    200: jsonResponse(envelope(deletedSchema), 'Removed'),
    ...errorResponses(403, 404, 409),
  },
});

export const listCategoriesRoute = createRoute({
  method: 'get',
  path: '/workspaces/{workspaceId}/project-categories',
  tags,
  summary: 'List project categories in a workspace',
  request: { params: WorkspaceParamsSchema },
  responses: {
    200: jsonResponse(envelope(z.array(ProjectCategorySchema)), 'Categories'),
    ...errorResponses(404),
  },
});

export const createCategoryRoute = createRoute({
  method: 'post',
  path: '/workspaces/{workspaceId}/project-categories',
  tags,
  summary: 'Create a project category (owner or admin)',
  request: { params: WorkspaceParamsSchema, ...jsonBody(CreateCategoryBodySchema) },
  responses: {
    201: jsonResponse(envelope(ProjectCategorySchema), 'Created category'),
    ...errorResponses(403, 404, 409),
  },
});

export const deleteCategoryRoute = createRoute({
  method: 'delete',
  path: '/workspaces/{workspaceId}/project-categories/{categoryId}',
  tags,
  summary: 'Delete a project category; its projects become uncategorised',
  request: { params: CategoryParamsSchema },
  responses: {
    200: jsonResponse(envelope(deletedSchema), 'Deleted'),
    ...errorResponses(403, 404),
  },
});

export const projectsRouter = createRouter()
  .openapi(createProjectRoute, controller.create)
  .openapi(listProjectsRoute, controller.list)
  .openapi(getProjectRoute, controller.get)
  .openapi(updateProjectRoute, controller.update)
  .openapi(deleteProjectRoute, controller.remove)
  .openapi(listProjectMembersRoute, controller.listMembers)
  .openapi(addProjectMemberRoute, controller.addMember)
  .openapi(updateProjectMemberRoute, controller.updateMember)
  .openapi(removeProjectMemberRoute, controller.removeMember)
  .openapi(listCategoriesRoute, controller.listCategories)
  .openapi(createCategoryRoute, controller.createCategory)
  .openapi(deleteCategoryRoute, controller.deleteCategory);
