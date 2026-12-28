import { createRoute, z } from '@hono/zod-openapi';
import { confirmEmailSchema, emailCodeRequestViewSchema } from '@begin/validators';
import { createRouter, envelope, errorResponses, jsonBody, jsonResponse } from '../../lib/openapi';
import * as controller from './email-verification.controller';

const tags = ['Email verification'];

export const sendCodeRoute = createRoute({
  method: 'post',
  path: '/users/me/email-verification',
  tags,
  summary: "Email a code to the caller's own address (at most one a minute)",
  responses: {
    200: jsonResponse(
      envelope(emailCodeRequestViewSchema.openapi('EmailCodeRequest')),
      'Whether a code was sent, and when the next one can be',
    ),
    ...errorResponses(409, 502),
  },
});

export const confirmRoute = createRoute({
  method: 'post',
  path: '/users/me/email-verification/confirm',
  tags,
  summary: "Confirm the caller's address with the code from the email",
  request: jsonBody(confirmEmailSchema.openapi('ConfirmEmailBody')),
  responses: {
    200: jsonResponse(
      envelope(z.object({ verified: z.literal(true) })),
      'The address is confirmed',
    ),
    ...errorResponses(),
  },
});

export const emailVerificationRouter = createRouter()
  .openapi(sendCodeRoute, controller.sendCode)
  .openapi(confirmRoute, controller.confirm);
