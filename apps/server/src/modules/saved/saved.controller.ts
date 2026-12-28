import type { RouteHandler } from '@hono/zod-openapi';
import { currentUser, type AppEnv } from '../../lib/context';
import { deleted, ok } from '../../lib/openapi';
import type { listSavedRoute, saveItemRoute, unsaveItemRoute } from './saved.routes';
import * as service from './saved.service';

export const list: RouteHandler<typeof listSavedRoute, AppEnv> = async (c) =>
  c.json(ok(await service.listSaved(c.var.db, currentUser(c).id)), 200);

export const save: RouteHandler<typeof saveItemRoute, AppEnv> = async (c) =>
  c.json(ok(await service.saveItem(c.var.db, currentUser(c).id, c.req.valid('json'))), 200);

export const unsave: RouteHandler<typeof unsaveItemRoute, AppEnv> = async (c) => {
  await service.unsaveItem(c.var.db, currentUser(c).id, c.req.valid('param'));
  return c.json(deleted(), 200);
};
