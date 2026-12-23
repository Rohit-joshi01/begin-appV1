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
