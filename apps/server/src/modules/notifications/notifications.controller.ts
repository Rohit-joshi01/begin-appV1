import type { RouteHandler } from '@hono/zod-openapi';
import { currentUser, type AppEnv } from '../../lib/context';
import { ok, paged } from '../../lib/openapi';
import type {
  getPreferencesRoute,
  listNotificationsRoute,
  markAllReadRoute,
  markReadRoute,
  updatePreferencesRoute,
} from './notifications.routes';
import * as service from './notifications.service';

export const list: RouteHandler<typeof listNotificationsRoute, AppEnv> = async (c) => {
  const page = await service.listNotifications(c.var.db, currentUser(c).id, c.req.valid('query'));
  return c.json(paged(page), 200);
};

export const markRead: RouteHandler<typeof markReadRoute, AppEnv> = async (c) => {
  const { notificationId } = c.req.valid('param');
  return c.json(ok(await service.markAsRead(c.var.db, currentUser(c).id, notificationId)), 200);
};

export const markAllRead: RouteHandler<typeof markAllReadRoute, AppEnv> = async (c) =>
  c.json(ok(await service.markAllAsRead(c.var.db, currentUser(c).id)), 200);

export const getPreferences: RouteHandler<typeof getPreferencesRoute, AppEnv> = async (c) =>
  c.json(ok(await service.getPreferences(c.var.db, currentUser(c).id)), 200);

export const updatePreferences: RouteHandler<typeof updatePreferencesRoute, AppEnv> = async (c) => {
  const prefs = await service.updatePreferences(c.var.db, currentUser(c).id, c.req.valid('json'));
  return c.json(ok(prefs), 200);
};
