import { defineMiddleware } from 'hono/handler';
import type { AppEnv } from '../lib/context';
import { AppError } from '../lib/errors';

/**
 * Once email is set up, an account can do nothing until its address is confirmed, except the
 * `openPaths` it needs to get there. People who sign in with Google or GitHub arrive confirmed.
 */
export function requireVerifiedEmail(openPaths: readonly string[]) {
  const open = new Set(openPaths);
  return defineMiddleware<AppEnv>(async (c, next) => {
    const { email, user } = c.var;
    if (email && user && !user.emailVerified && !open.has(c.req.path)) {
      throw new AppError('EMAIL_NOT_VERIFIED', 'Confirm your email address first', 403);
    }
    await next();
  });
}
