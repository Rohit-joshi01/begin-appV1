import type { RouteHandler } from '@hono/zod-openapi';
import { currentUser, type AppEnv } from '../../lib/context';
import { deleted, ok } from '../../lib/openapi';
import type { likePostRoute, listLikesRoute, unlikePostRoute } from './likes.routes';
import * as service from './likes.service';

export const list: RouteHandler<typeof listLikesRoute, AppEnv> = async (c) =>
  c.json(ok(await service.listLikes(c.var.db, currentUser(c).id)), 200);

export const like: RouteHandler<typeof likePostRoute, AppEnv> = async (c) =>
  c.json(ok(await service.likePost(c.var.db, currentUser(c), c.req.valid('json'))), 200);

export const unlike: RouteHandler<typeof unlikePostRoute, AppEnv> = async (c) => {
  await service.unlikePost(c.var.db, currentUser(c).id, c.req.valid('param'));
  return c.json(deleted(), 200);
};
