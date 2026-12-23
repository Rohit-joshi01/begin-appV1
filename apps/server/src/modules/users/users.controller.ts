import type { RouteHandler } from '@hono/zod-openapi';
import { currentUser, type AppEnv } from '../../lib/context';
import { ok } from '../../lib/openapi';
import type { getMeRoute, getUserRoute, updateMeRoute } from './users.routes';
import * as service from './users.service';

export const getMe: RouteHandler<typeof getMeRoute, AppEnv> = async (c) => {
  const user = await service.getCurrentUser(c.var.db, currentUser(c).id);
  return c.json(ok(user), 200);
};

export const updateMe: RouteHandler<typeof updateMeRoute, AppEnv> = async (c) => {
  const user = await service.updateCurrentUser(c.var.db, currentUser(c).id, c.req.valid('json'));
  return c.json(ok(user), 200);
};

export const getUser: RouteHandler<typeof getUserRoute, AppEnv> = async (c) => {
  const user = await service.getUserById(c.var.db, c.req.valid('param').userId);
  return c.json(ok(user), 200);
};
