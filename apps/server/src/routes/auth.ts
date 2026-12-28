import { Hono } from 'hono';
import type { AppEnv } from '../lib/context';
import { withoutSessionTokens } from '../lib/auth-response';
import { rateLimit } from '../middleware/rate-limit';

/**
 * Better Auth endpoints (sign-up, sign-in, sign-out, OAuth callbacks, session) under /api/auth.
 * Sign-in, sign-up and password flows are rate limited per IP. The session lives only in the
 * httpOnly cookie, so its token is taken out of every JSON body.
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

authRouter.on(['GET', 'POST'], '/*', async (c) =>
  withoutSessionTokens(await c.var.auth.handler(c.req.raw)),
);
