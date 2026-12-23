import { createRoute, z } from '@hono/zod-openapi';
import {
  createRouter,
  deletedSchema,
  envelope,
  errorResponses,
  jsonBody,
  jsonResponse,
} from '../../lib/openapi';
import * as controller from './milestones.controller';
import {
  AddMilestoneTaskBodySchema,
  CreateMilestoneBodySchema,
  MilestoneDetailSchema,
  MilestoneParamsSchema,
  MilestoneSchema,
  MilestoneTaskParamsSchema,
  ProjectParamsSchema,
  UpdateMilestoneBodySchema,
} from './milestones.schema';

const tags = ['Milestones'];

export const listMilestonesRoute = createRoute({
  method: 'get',
  path: '/projects/{projectId}/milestones',
  tags,
  summary: 'List milestones with progress',
  request: { params: ProjectParamsSchema },
  responses: {
    200: jsonResponse(envelope(z.array(MilestoneSchema)), 'Milestones'),
    ...errorResponses(404),
  },
});

export const createMilestoneRoute = createRoute({
  method: 'post',
  path: '/projects/{projectId}/milestones',
  tags,
  summary: 'Create a milestone',
  request: { params: ProjectParamsSchema, ...jsonBody(CreateMilestoneBodySchema) },
  responses: {
    201: jsonResponse(envelope(MilestoneDetailSchema), 'Created milestone'),
    ...errorResponses(403, 404),
  },
});

export const getMilestoneRoute = createRoute({
  method: 'get',
  path: '/milestones/{milestoneId}',
  tags,
  summary: 'Get a milestone with its tasks and progress',
  request: { params: MilestoneParamsSchema },
  responses: {
    200: jsonResponse(envelope(MilestoneDetailSchema), 'Milestone'),
    ...errorResponses(404),
  },
});

export const updateMilestoneRoute = createRoute({
  method: 'patch',
  path: '/milestones/{milestoneId}',
  tags,
  summary: 'Update a milestone',
  request: { params: MilestoneParamsSchema, ...jsonBody(UpdateMilestoneBodySchema) },
  responses: {
    200: jsonResponse(envelope(MilestoneDetailSchema), 'Updated milestone'),
    ...errorResponses(403, 404),
  },
});

export const deleteMilestoneRoute = createRoute({
  method: 'delete',
  path: '/milestones/{milestoneId}',
  tags,
  summary: 'Delete a milestone (project manager); its tasks are kept',
  request: { params: MilestoneParamsSchema },
  responses: {
    200: jsonResponse(envelope(deletedSchema), 'Deleted'),
    ...errorResponses(403, 404),
  },
});

export const addMilestoneTaskRoute = createRoute({
  method: 'post',
  path: '/milestones/{milestoneId}/tasks',
  tags,
  summary: 'Associate a task from the same project with the milestone',
  request: { params: MilestoneParamsSchema, ...jsonBody(AddMilestoneTaskBodySchema) },
  responses: {
    200: jsonResponse(envelope(MilestoneDetailSchema), 'Milestone'),
    ...errorResponses(403, 404, 409),
  },
});

export const removeMilestoneTaskRoute = createRoute({
  method: 'delete',
  path: '/milestones/{milestoneId}/tasks/{taskId}',
  tags,
  summary: 'Remove a task from the milestone',
  request: { params: MilestoneTaskParamsSchema },
  responses: {
    200: jsonResponse(envelope(MilestoneDetailSchema), 'Milestone'),
    ...errorResponses(403, 404),
  },
});

export const milestonesRouter = createRouter()
  .openapi(listMilestonesRoute, controller.list)
  .openapi(createMilestoneRoute, controller.create)
  .openapi(getMilestoneRoute, controller.get)
  .openapi(updateMilestoneRoute, controller.update)
  .openapi(deleteMilestoneRoute, controller.remove)
  .openapi(addMilestoneTaskRoute, controller.addTask)
  .openapi(removeMilestoneTaskRoute, controller.removeTask);
