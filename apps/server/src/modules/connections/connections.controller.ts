import type { RouteHandler } from '@hono/zod-openapi';
import { announceAcceptedRequests } from '../../lib/broadcast';
import { currentUser, type AppEnv } from '../../lib/context';
import { cursorPaged, deleted, ok } from '../../lib/openapi';
import type {
  acceptConnectionRoute,
  declineConnectionRoute,
  listConnectionsRoute,
  removeConnectionRoute,
  requestConnectionRoute,
} from './connections.routes';
import { acceptRequestsBetween } from '../messaging/messaging.service';
import * as service from './connections.service';

export const list: RouteHandler<typeof listConnectionsRoute, AppEnv> = async (c) => {
  const page = await service.listConnections(c.var.db, currentUser(c).id, c.req.valid('query'));
  return c.json(cursorPaged(page), 200);
};

export const request: RouteHandler<typeof requestConnectionRoute, AppEnv> = async (c) => {
  const me = currentUser(c);
  const { connection, created } = await service.requestConnection(
    c.var.db,
    { id: me.id, name: me.name },
    c.req.valid('json'),
  );
  // Asking someone who already asked you connects you both, as accepting does.
  if (connection.status === 'accepted') {
    await announceAcceptedRequests(
      c,
      await acceptRequestsBetween(c.var.db, me.id, [connection.person.userId]),
    );
  }
  return created ? c.json(ok(connection), 201) : c.json(ok(connection), 200);
};

export const accept: RouteHandler<typeof acceptConnectionRoute, AppEnv> = async (c) => {
  const me = currentUser(c);
  const view = await service.acceptConnection(
    c.var.db,
    { id: me.id, name: me.name },
    c.req.valid('param').connectionId,
  );
  // Connected people message each other directly: a pending message request between them
  // moves to Direct.
  await announceAcceptedRequests(
    c,
    await acceptRequestsBetween(c.var.db, me.id, [view.person.userId]),
  );
  return c.json(ok(view), 200);
};

export const decline: RouteHandler<typeof declineConnectionRoute, AppEnv> = async (c) => {
  const me = currentUser(c);
  const view = await service.declineConnection(
    c.var.db,
    { id: me.id, name: me.name },
    c.req.valid('param').connectionId,
  );
  return c.json(ok(view), 200);
};

export const remove: RouteHandler<typeof removeConnectionRoute, AppEnv> = async (c) => {
  await service.removeConnection(c.var.db, currentUser(c).id, c.req.valid('param').connectionId);
  return c.json(deleted(), 200);
};
