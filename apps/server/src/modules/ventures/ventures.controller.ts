import type { RouteHandler } from '@hono/zod-openapi';
import { currentUser, type AppEnv } from '../../lib/context';
import { ok, paged } from '../../lib/openapi';
import type { getVentureRoute, listVenturesRoute } from './ventures.routes';
import * as service from './ventures.service';

export const list: RouteHandler<typeof listVenturesRoute, AppEnv> = async (c) =>
  c.json(paged(await service.listVentures(c.var.db, currentUser(c).id, c.req.valid('query'))), 200);

export const get: RouteHandler<typeof getVentureRoute, AppEnv> = async (c) => {
  const { projectId } = c.req.valid('param');
  return c.json(ok(await service.getVenture(c.var.db, currentUser(c).id, projectId)), 200);
};
