import type { RouteHandler } from '@hono/zod-openapi';
import { currentUser, type AppEnv } from '../../lib/context';
import { deleted, ok, paged } from '../../lib/openapi';
import type {
  addAssigneeRoute,
  addCommentRoute,
  createTaskRoute,
  deleteCommentRoute,
  deleteTaskRoute,
  getTaskRoute,
  listActivityRoute,
  listCommentsRoute,
  listTasksRoute,
  removeAssigneeRoute,
  updateTaskRoute,
} from './tasks.routes';
import * as service from './tasks.service';

export const create: RouteHandler<typeof createTaskRoute, AppEnv> = async (c) => {
  const { projectId } = c.req.valid('param');
  const t = await service.createTask(c.var.db, currentUser(c).id, projectId, c.req.valid('json'));
  return c.json(ok(t), 201);
};

export const list: RouteHandler<typeof listTasksRoute, AppEnv> = async (c) => {
  const { projectId } = c.req.valid('param');
  const page = await service.listTasks(
    c.var.db,
    currentUser(c).id,
    projectId,
    c.req.valid('query'),
  );
  return c.json(paged(page), 200);
};

export const get: RouteHandler<typeof getTaskRoute, AppEnv> = async (c) => {
  const { taskId } = c.req.valid('param');
  return c.json(ok(await service.getTask(c.var.db, currentUser(c).id, taskId)), 200);
};

export const update: RouteHandler<typeof updateTaskRoute, AppEnv> = async (c) => {
  const { taskId } = c.req.valid('param');
  const t = await service.updateTask(c.var.db, currentUser(c).id, taskId, c.req.valid('json'));
  return c.json(ok(t), 200);
};

export const remove: RouteHandler<typeof deleteTaskRoute, AppEnv> = async (c) => {
  await service.deleteTask(c.var.db, currentUser(c).id, c.req.valid('param').taskId);
  return c.json(deleted(), 200);
};

export const addAssignee: RouteHandler<typeof addAssigneeRoute, AppEnv> = async (c) => {
  const { taskId } = c.req.valid('param');
  const t = await service.addAssignee(
    c.var.db,
    currentUser(c).id,
    taskId,
    c.req.valid('json').userId,
  );
  return c.json(ok(t), 200);
};

export const removeAssignee: RouteHandler<typeof removeAssigneeRoute, AppEnv> = async (c) => {
  const { taskId, userId } = c.req.valid('param');
  return c.json(ok(await service.removeAssignee(c.var.db, currentUser(c).id, taskId, userId)), 200);
};

export const listComments: RouteHandler<typeof listCommentsRoute, AppEnv> = async (c) => {
  const { taskId } = c.req.valid('param');
  const page = await service.listComments(
    c.var.db,
    currentUser(c).id,
    taskId,
    c.req.valid('query'),
  );
  return c.json(paged(page), 200);
};

export const addComment: RouteHandler<typeof addCommentRoute, AppEnv> = async (c) => {
  const { taskId } = c.req.valid('param');
  const comment = await service.addComment(
    c.var.db,
    currentUser(c),
    taskId,
    c.req.valid('json').body,
  );
  return c.json(ok(comment), 201);
};

export const deleteComment: RouteHandler<typeof deleteCommentRoute, AppEnv> = async (c) => {
  const { taskId, commentId } = c.req.valid('param');
  await service.deleteComment(c.var.db, currentUser(c).id, taskId, commentId);
  return c.json(deleted(), 200);
};

export const listActivity: RouteHandler<typeof listActivityRoute, AppEnv> = async (c) => {
  const { taskId } = c.req.valid('param');
  const page = await service.listActivity(
    c.var.db,
    currentUser(c).id,
    taskId,
    c.req.valid('query'),
  );
  return c.json(paged(page), 200);
};
