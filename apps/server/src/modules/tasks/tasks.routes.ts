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
import * as controller from './tasks.controller';
import {
  AssigneeParamsSchema,
  AssignTaskBodySchema,
  CommentParamsSchema,
  CreateCommentBodySchema,
  CreateTaskBodySchema,
  ListTasksQuery,
  PaginationQuery,
  ProjectParamsSchema,
  TaskActivitySchema,
  TaskCommentSchema,
  TaskParamsSchema,
  TaskSchema,
  UpdateTaskBodySchema,
} from './tasks.schema';

const tags = ['Tasks'];

export const createTaskRoute = createRoute({
  method: 'post',
  path: '/projects/{projectId}/tasks',
  tags,
  summary: 'Create a task (project members and workspace owners/admins)',
  request: { params: ProjectParamsSchema, ...jsonBody(CreateTaskBodySchema) },
  responses: {
    201: jsonResponse(envelope(TaskSchema), 'Created task'),
    ...errorResponses(403, 404),
  },
});

export const listTasksRoute = createRoute({
  method: 'get',
  path: '/projects/{projectId}/tasks',
  tags,
  summary: 'List tasks with filtering, search and sorting',
  request: { params: ProjectParamsSchema, query: ListTasksQuery },
  responses: {
    200: jsonResponse(pagedEnvelope(TaskSchema), 'Tasks'),
    ...errorResponses(404),
  },
});

export const getTaskRoute = createRoute({
  method: 'get',
  path: '/tasks/{taskId}',
  tags,
  summary: 'Get a task',
  request: { params: TaskParamsSchema },
  responses: {
    200: jsonResponse(envelope(TaskSchema), 'Task'),
    ...errorResponses(404),
  },
});

export const updateTaskRoute = createRoute({
  method: 'patch',
  path: '/tasks/{taskId}',
  tags,
  summary: 'Update a task',
  request: { params: TaskParamsSchema, ...jsonBody(UpdateTaskBodySchema) },
  responses: {
    200: jsonResponse(envelope(TaskSchema), 'Updated task'),
    ...errorResponses(403, 404),
  },
});

export const deleteTaskRoute = createRoute({
  method: 'delete',
  path: '/tasks/{taskId}',
  tags,
  summary: 'Delete a task (its creator or a project manager)',
  request: { params: TaskParamsSchema },
  responses: {
    200: jsonResponse(envelope(deletedSchema), 'Deleted'),
    ...errorResponses(403, 404),
  },
});

export const addAssigneeRoute = createRoute({
  method: 'post',
  path: '/tasks/{taskId}/assignees',
  tags,
  summary: 'Assign a project member to the task',
  request: { params: TaskParamsSchema, ...jsonBody(AssignTaskBodySchema) },
  responses: {
    200: jsonResponse(envelope(TaskSchema), 'Task with assignees'),
    ...errorResponses(403, 404, 409),
  },
});

export const removeAssigneeRoute = createRoute({
  method: 'delete',
  path: '/tasks/{taskId}/assignees/{userId}',
  tags,
  summary: 'Unassign a user from the task',
  request: { params: AssigneeParamsSchema },
  responses: {
    200: jsonResponse(envelope(TaskSchema), 'Task with assignees'),
    ...errorResponses(403, 404),
  },
});

export const listCommentsRoute = createRoute({
  method: 'get',
  path: '/tasks/{taskId}/comments',
  tags,
  summary: 'List comments (oldest first)',
  request: { params: TaskParamsSchema, query: PaginationQuery },
  responses: {
    200: jsonResponse(pagedEnvelope(TaskCommentSchema), 'Comments'),
    ...errorResponses(404),
  },
});

export const addCommentRoute = createRoute({
  method: 'post',
  path: '/tasks/{taskId}/comments',
  tags,
  summary: 'Comment on a task',
  request: { params: TaskParamsSchema, ...jsonBody(CreateCommentBodySchema) },
  responses: {
    201: jsonResponse(envelope(TaskCommentSchema), 'Created comment'),
    ...errorResponses(403, 404),
  },
});

export const deleteCommentRoute = createRoute({
  method: 'delete',
  path: '/tasks/{taskId}/comments/{commentId}',
  tags,
  summary: 'Delete a comment (its author or a project manager)',
  request: { params: CommentParamsSchema },
  responses: {
    200: jsonResponse(envelope(deletedSchema), 'Deleted'),
    ...errorResponses(403, 404),
  },
});

export const listActivityRoute = createRoute({
  method: 'get',
  path: '/tasks/{taskId}/activity',
  tags,
  summary: 'Task activity log (newest first)',
  request: { params: TaskParamsSchema, query: PaginationQuery },
  responses: {
    200: jsonResponse(pagedEnvelope(TaskActivitySchema), 'Activity'),
    ...errorResponses(404),
  },
});

export const tasksRouter = createRouter()
  .openapi(createTaskRoute, controller.create)
  .openapi(listTasksRoute, controller.list)
  .openapi(getTaskRoute, controller.get)
  .openapi(updateTaskRoute, controller.update)
  .openapi(deleteTaskRoute, controller.remove)
  .openapi(addAssigneeRoute, controller.addAssignee)
  .openapi(removeAssigneeRoute, controller.removeAssignee)
  .openapi(listCommentsRoute, controller.listComments)
  .openapi(addCommentRoute, controller.addComment)
  .openapi(deleteCommentRoute, controller.deleteComment)
  .openapi(listActivityRoute, controller.listActivity);
