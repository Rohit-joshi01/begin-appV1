import { defineMiddleware } from 'hono/handler';
import type { AppEnv } from '../lib/context';
import { rateLimited } from '../lib/errors';

/**
 * Applies the Workers Rate Limiting binding (`AUTH_RATE_LIMITER`) per client IP and path.
 * Only state-changing requests are limited. When the binding is not configured (for example
 * in unit tests) the middleware is a no-op; production must configure it in wrangler.jsonc.
 */
export const rateLimit = defineMiddleware<AppEnv>(async (c, next) => {
  const limiter = c.env.AUTH_RATE_LIMITER;
  if (limiter && c.req.method === 'POST') {
    const ip = c.req.header('cf-connecting-ip') ?? 'unknown';
    const { success } = await limiter.limit({ key: `${ip}:${c.req.path}` });
    if (!success) throw rateLimited();
  }
  await next();
});

/** `/api/v1/workspaces/123` → `workspaces`. */
const routeGroup = (path: string) => path.replace(/^\/api\/v1\//, '').split('/')[0] ?? '';

/**
 * Per-user limit (`DISCOVERY_RATE_LIMITER`) for discovery searches, place/campus lookups and
 * social actions, so nobody can sweep the directory or probe distances by brute force.
 * Keyed by the signed-in user and the route group; a no-op without the binding.
 */
export const userRateLimit = defineMiddleware<AppEnv>(async (c, next) => {
  const limiter = c.env.DISCOVERY_RATE_LIMITER;
  const userId = c.var.user?.id;
  if (limiter && userId) {
    const { success } = await limiter.limit({ key: `${userId}:${routeGroup(c.req.path)}` });
    if (!success) throw rateLimited();
  }
  await next();
});

/**
 * Per-user limits for the whole API: `API_RATE_LIMITER` counts every request, and
 * `WRITE_RATE_LIMITER` counts requests that change something (new ventures, projects,
 * milestones, asks, chats, …) per route group. Both are far above what a person can do by
 * hand; they stop scripts. No-ops without the bindings.
 */
export const apiRateLimit = defineMiddleware<AppEnv>(async (c, next) => {
  const userId = c.var.user?.id;
  if (userId) {
    const isWrite = !['GET', 'HEAD', 'OPTIONS'].includes(c.req.method);
    const results = await Promise.all([
      c.env.API_RATE_LIMITER?.limit({ key: userId }),
      isWrite
        ? c.env.WRITE_RATE_LIMITER?.limit({ key: `${userId}:${routeGroup(c.req.path)}` })
        : undefined,
    ]);
    if (results.some((result) => result?.success === false)) throw rateLimited();
  }
  await next();
});
