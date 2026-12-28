import { createRoute, z } from '@hono/zod-openapi';
import {
  createRouter,
  deletedSchema,
  envelope,
  errorResponses,
  jsonBody,
  jsonResponse,
} from '../../lib/openapi';
import * as controller from './saved.controller';
import { SavedItemParamsSchema, SavedItemSchema, SaveItemBodySchema } from './saved.schema';

const tags = ['Saved'];

export const listSavedRoute = createRoute({
  method: 'get',
  path: '/saved',
  tags,
  summary: 'Your saved posts, latest save first',
  description:
    'Ventures and asks you saved, newest save first (up to 200). Anything you can no longer ' +
    'see, as a teammate or on Explore, or that was deleted, is left out.',
  responses: {
    200: jsonResponse(envelope(z.array(SavedItemSchema)), 'Saved posts'),
    ...errorResponses(401),
  },
});

export const saveItemRoute = createRoute({
  method: 'put',
  path: '/saved',
  tags,
  summary: 'Save a venture or an ask to your account (idempotent)',
  request: { ...jsonBody(SaveItemBodySchema) },
  responses: {
    200: jsonResponse(envelope(SavedItemSchema), 'The saved post'),
    ...errorResponses(401, 404),
  },
});

export const unsaveItemRoute = createRoute({
  method: 'delete',
  path: '/saved/{kind}/{targetId}',
  tags,
  summary: 'Remove a saved post (idempotent)',
  request: { params: SavedItemParamsSchema },
  responses: {
    200: jsonResponse(envelope(deletedSchema), 'Removed'),
    ...errorResponses(401),
  },
});

export const savedRouter = createRouter()
  .openapi(listSavedRoute, controller.list)
  .openapi(saveItemRoute, controller.save)
  .openapi(unsaveItemRoute, controller.unsave);
