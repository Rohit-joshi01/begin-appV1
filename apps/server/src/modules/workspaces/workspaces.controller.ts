import type { RouteHandler } from '@hono/zod-openapi';
import { currentUser, type AppEnv } from '../../lib/context';
import { deleted, ok, paged } from '../../lib/openapi';
import type {
  createWorkspaceRoute,
  deleteWorkspaceRoute,
  getWorkspaceRoute,
  listWorkspacesRoute,
  updateWorkspaceRoute,
} from './workspaces.routes';
import * as service from './workspaces.service';

export const create: RouteHandler<typeof createWorkspaceRoute, AppEnv> = async (c) => {
  const ws = await service.createWorkspace(c.var.db, currentUser(c).id, c.req.valid('json'));
  return c.json(ok(ws), 201);
};

export const list: RouteHandler<typeof listWorkspacesRoute, AppEnv> = async (c) => {
  const page = await service.listMyWorkspaces(c.var.db, currentUser(c).id, c.req.valid('query'));
  return c.json(paged(page), 200);
};

export const get: RouteHandler<typeof getWorkspaceRoute, AppEnv> = async (c) => {
  const { workspaceId } = c.req.valid('param');
  return c.json(ok(await service.getWorkspace(c.var.db, currentUser(c).id, workspaceId)), 200);
};

export const update: RouteHandler<typeof updateWorkspaceRoute, AppEnv> = async (c) => {
  const { workspaceId } = c.req.valid('param');
  const ws = await service.updateWorkspace(
    c.var.db,
    currentUser(c).id,
    workspaceId,
    c.req.valid('json'),
  );
  return c.json(ok(ws), 200);
};

export const remove: RouteHandler<typeof deleteWorkspaceRoute, AppEnv> = async (c) => {
  await service.deleteWorkspace(c.var.db, currentUser(c).id, c.req.valid('param').workspaceId);
  return c.json(deleted(), 200);
};
