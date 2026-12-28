import { createRoute, z } from '@hono/zod-openapi';
import {
  createRouter,
  deletedSchema,
  envelope,
  errorResponses,
  jsonBody,
  jsonResponse,
} from '../../lib/openapi';
import * as controller from './likes.controller';
import { LikeBodySchema, LikeParamsSchema, LikeSchema } from './likes.schema';

const tags = ['Likes'];

export const listLikesRoute = createRoute({
  method: 'get',
  path: '/likes',
  tags,
  summary: 'Posts you liked, latest first',
  description: 'Ventures and asks you liked, newest first (up to 500), to mark them in the feed.',
  responses: {
    200: jsonResponse(envelope(z.array(LikeSchema)), 'Your likes'),
    ...errorResponses(401),
  },
});

export const likePostRoute = createRoute({
  method: 'put',
  path: '/likes',
  tags,
  summary: 'Like a venture or an ask (idempotent)',
  description:
    'The post must be one you can see. Its creator is notified (`post_liked`) the first time ' +
    'you like it; liking your own post notifies no one.',
  request: { ...jsonBody(LikeBodySchema) },
  responses: {
    200: jsonResponse(envelope(LikeSchema), 'The like'),
    ...errorResponses(401, 404),
  },
});

export const unlikePostRoute = createRoute({
  method: 'delete',
  path: '/likes/{kind}/{targetId}',
  tags,
  summary: 'Take back a like (idempotent)',
  request: { params: LikeParamsSchema },
  responses: {
    200: jsonResponse(envelope(deletedSchema), 'Removed'),
    ...errorResponses(401),
  },
});

export const likesRouter = createRouter()
  .openapi(listLikesRoute, controller.list)
  .openapi(likePostRoute, controller.like)
  .openapi(unlikePostRoute, controller.unlike);
