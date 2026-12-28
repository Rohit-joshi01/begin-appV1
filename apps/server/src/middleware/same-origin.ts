import { defineMiddleware } from 'hono/handler';
import type { AppEnv } from '../lib/context';
import { forbidden } from '../lib/errors';

const READ_ONLY = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Refuses changes requested from another website (CSRF). The session cookie is already
 * `SameSite=Lax`, so browsers don't attach it to such requests; this is the server's own check.
 *
 * Browsers always say where a change comes from (`Origin`, or `Sec-Fetch-Site`) and page
 * scripts can't alter either header. Requests with neither come from programs, not from a page
 * someone was tricked into opening, and pass on to the session check.
 */
export const sameOrigin = defineMiddleware<AppEnv>(async (c, next) => {
  if (!READ_ONLY.has(c.req.method)) {
    const { corsOrigins, auth } = c.var.config;
    const origin = c.req.header('origin');
    const allowed = origin
      ? corsOrigins.includes(origin) || origin === new URL(auth.baseURL).origin
      : c.req.header('sec-fetch-site') !== 'cross-site';
    if (!allowed) throw forbidden('This website may not make changes here');
  }
  await next();
});
