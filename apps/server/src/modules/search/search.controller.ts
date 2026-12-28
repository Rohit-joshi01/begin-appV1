import type { RouteHandler } from '@hono/zod-openapi';
import { currentUser, type AppEnv } from '../../lib/context';
import { ok } from '../../lib/openapi';
import type { searchTermsRoute } from './search.routes';
import * as service from './search.service';

export const terms: RouteHandler<typeof searchTermsRoute, AppEnv> = async (c) =>
  c.json(ok(await service.searchTerms(c.var.db, currentUser(c).id)), 200);
