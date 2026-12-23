import { Hono } from 'hono';
import type { AppEnv } from '../lib/context';
import { rateLimit } from '../middleware/rate-limit';

/**
 * Better Auth endpoints (sign-up, sign-in, sign-out, OAuth callbacks, session) under /api/auth.
 * Sign-in, sign-up and password flows are rate limited per IP.
 */
export const authRouter = new Hono<AppEnv>();

for (const path of [
  '/sign-in/*',
  '/sign-up/*',
  '/forget-password',
  '/request-password-reset',
  '/reset-password',
]) {
  authRouter.use(path, rateLimit);
}

authRouter.on(['GET', 'POST'], '/*', (c) => c.var.auth.handler(c.req.raw));
