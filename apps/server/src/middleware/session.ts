import { defineMiddleware } from 'hono/handler';
import type { AppEnv } from '../lib/context';
import { unauthorized } from '../lib/errors';

/** Resolves the Better Auth session from the request cookies, if any. */
export const sessionMiddleware = defineMiddleware<AppEnv>(async (c, next) => {
  const result = await c.var.auth.api.getSession({ headers: c.req.raw.headers });
  c.set('user', result?.user ?? null);
  c.set('session', result?.session ?? null);
  await next();
});

/** Rejects requests without a valid session, except for the listed public paths. */
export function requireAuth(publicPaths: readonly string[] = []) {
  const open = new Set(publicPaths);
  return defineMiddleware<AppEnv>(async (c, next) => {
    if (!open.has(c.req.path) && !c.var.user) throw unauthorized();
    await next();
  });
}
