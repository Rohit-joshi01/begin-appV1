import type { RouteHandler } from '@hono/zod-openapi';
import { currentUser, type AppEnv } from '../../lib/context';
import { conflict } from '../../lib/errors';
import { ok } from '../../lib/openapi';
import type { confirmRoute, sendCodeRoute } from './email-verification.routes';
import * as service from './email-verification.service';

export const sendCode: RouteHandler<typeof sendCodeRoute, AppEnv> = async (c) => {
  const { db, config, email } = c.var;
  const user = currentUser(c);
  if (!email) throw conflict("Email verification isn't set up on this server");
  if (user.emailVerified) throw conflict('Your email is already confirmed');
  return c.json(ok(await service.sendCode(db, config.auth.secret, email, user)), 200);
};

export const confirm: RouteHandler<typeof confirmRoute, AppEnv> = async (c) => {
  const user = currentUser(c);
  if (!user.emailVerified) {
    await service.confirmCode(c.var.db, c.var.config.auth.secret, user, c.req.valid('json').code);
  }
  return c.json(ok({ verified: true as const }), 200);
};
