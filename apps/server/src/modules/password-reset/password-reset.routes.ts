import { createRoute, z } from '@hono/zod-openapi';
import {
  passwordResetRequestViewSchema,
  requestPasswordResetSchema,
  resetPasswordSchema,
} from '@begin/validators';
import { createRouter, envelope, errorResponses, jsonBody, jsonResponse } from '../../lib/openapi';
import * as controller from './password-reset.controller';

const tags = ['Password reset'];

export const requestResetRoute = createRoute({
  method: 'post',
  path: '/password-reset',
  tags,
  summary: 'Email a code for choosing a new password, if the address has an account',
  request: jsonBody(requestPasswordResetSchema.openapi('RequestPasswordResetBody')),
  responses: {
    200: jsonResponse(
      envelope(passwordResetRequestViewSchema.openapi('PasswordResetRequest')),
      'The same answer whether or not the address has an account',
    ),
    ...errorResponses(409, 429, 502),
  },
});

export const resetPasswordRoute = createRoute({
  method: 'post',
  path: '/password-reset/confirm',
  tags,
  summary: 'Set a new password with the code from the email, and log out everywhere',
  request: jsonBody(resetPasswordSchema.openapi('ResetPasswordBody')),
  responses: {
    200: jsonResponse(envelope(z.object({ reset: z.literal(true) })), 'The new password works now'),
    ...errorResponses(409, 429),
  },
});

export const passwordResetRouter = createRouter()
  .openapi(requestResetRoute, controller.requestReset)
  .openapi(resetPasswordRoute, controller.resetPassword);
