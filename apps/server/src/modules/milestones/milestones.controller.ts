import type { RouteHandler } from '@hono/zod-openapi';
import { currentUser, type AppEnv } from '../../lib/context';
import { deleted, ok } from '../../lib/openapi';
import type {
  addMilestoneTaskRoute,
  createMilestoneRoute,
  deleteMilestoneRoute,
  getMilestoneRoute,
  listMilestonesRoute,
  removeMilestoneTaskRoute,
  updateMilestoneRoute,
} from './milestones.routes';
import * as service from './milestones.service';

export const list: RouteHandler<typeof listMilestonesRoute, AppEnv> = async (c) => {
  const { projectId } = c.req.valid('param');
  return c.json(ok(await service.listMilestones(c.var.db, currentUser(c).id, projectId)), 200);
};

export const create: RouteHandler<typeof createMilestoneRoute, AppEnv> = async (c) => {
  const { projectId } = c.req.valid('param');
  const m = await service.createMilestone(
    c.var.db,
    currentUser(c).id,
    projectId,
    c.req.valid('json'),
  );
  return c.json(ok(m), 201);
};

export const get: RouteHandler<typeof getMilestoneRoute, AppEnv> = async (c) => {
  const { milestoneId } = c.req.valid('param');
  return c.json(ok(await service.getMilestone(c.var.db, currentUser(c).id, milestoneId)), 200);
};

export const update: RouteHandler<typeof updateMilestoneRoute, AppEnv> = async (c) => {
  const { milestoneId } = c.req.valid('param');
  const m = await service.updateMilestone(
    c.var.db,
    currentUser(c).id,
    milestoneId,
    c.req.valid('json'),
  );
  return c.json(ok(m), 200);
};

export const remove: RouteHandler<typeof deleteMilestoneRoute, AppEnv> = async (c) => {
  await service.deleteMilestone(c.var.db, currentUser(c).id, c.req.valid('param').milestoneId);
  return c.json(deleted(), 200);
};

export const addTask: RouteHandler<typeof addMilestoneTaskRoute, AppEnv> = async (c) => {
  const { milestoneId } = c.req.valid('param');
  const m = await service.addTask(
    c.var.db,
    currentUser(c).id,
    milestoneId,
    c.req.valid('json').taskId,
  );
  return c.json(ok(m), 200);
};

export const removeTask: RouteHandler<typeof removeMilestoneTaskRoute, AppEnv> = async (c) => {
  const { milestoneId, taskId } = c.req.valid('param');
  return c.json(
    ok(await service.removeTask(c.var.db, currentUser(c).id, milestoneId, taskId)),
    200,
  );
};
