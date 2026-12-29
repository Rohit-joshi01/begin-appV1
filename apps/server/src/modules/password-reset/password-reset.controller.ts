import type { RouteHandler } from '@hono/zod-openapi';
import type { AppEnv } from '../../lib/context';
import { conflict } from '../../lib/errors';
import { ok } from '../../lib/openapi';
import type { requestResetRoute, resetPasswordRoute } from './password-reset.routes';
import * as service from './password-reset.service';

const notSetUp = () => conflict("Password reset isn't set up on this server");

export const requestReset: RouteHandler<typeof requestResetRoute, AppEnv> = async (c) => {
  const { db, config, email: send } = c.var;
  if (!send) throw notSetUp();
  const { email } = c.req.valid('json');
  return c.json(ok(await service.requestReset(db, config.auth.secret, send, email)), 200);
};

export const resetPassword: RouteHandler<typeof resetPasswordRoute, AppEnv> = async (c) => {
  const { db, config, auth, email: send } = c.var;
  if (!send) throw notSetUp();
  const { password: hasher } = await auth.$context;
  await service.resetPassword(db, config.auth.secret, hasher.hash, c.req.valid('json'));
  return c.json(ok({ reset: true as const }), 200);
};
