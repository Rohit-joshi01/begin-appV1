import { createRoute } from '@hono/zod-openapi';
import { createRouter, envelope, errorResponses, jsonBody, jsonResponse } from '../../lib/openapi';
import * as controller from './users.controller';
import {
  CurrentUserSchema,
  PublicUserSchema,
  UpdateUserBodySchema,
  UserIdParamsSchema,
} from './users.schema';

const tags = ['Users'];

export const getMeRoute = createRoute({
  method: 'get',
  path: '/users/me',
  tags,
  summary: 'Get the authenticated user',
  responses: {
    200: jsonResponse(envelope(CurrentUserSchema), 'Current user'),
    ...errorResponses(),
  },
});

export const updateMeRoute = createRoute({
  method: 'patch',
  path: '/users/me',
  tags,
  summary: 'Update the authenticated user',
  request: jsonBody(UpdateUserBodySchema),
  responses: {
    200: jsonResponse(envelope(CurrentUserSchema), 'Updated user'),
    ...errorResponses(),
  },
});

export const getUserRoute = createRoute({
  method: 'get',
  path: '/users/{userId}',
  tags,
  summary: 'Get public information about a user',
  request: { params: UserIdParamsSchema },
  responses: {
    200: jsonResponse(envelope(PublicUserSchema), 'User'),
    ...errorResponses(404),
  },
});

export const usersRouter = createRouter()
  .openapi(getMeRoute, controller.getMe)
  .openapi(updateMeRoute, controller.updateMe)
  .openapi(getUserRoute, controller.getUser);
