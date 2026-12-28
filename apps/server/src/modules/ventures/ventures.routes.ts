import { createRoute } from '@hono/zod-openapi';
import {
  createRouter,
  cursorEnvelope,
  envelope,
  errorResponses,
  jsonResponse,
  pagedEnvelope,
} from '../../lib/openapi';
import * as controller from './ventures.controller';
import {
  ListVenturesQuery,
  VentureFeedItemSchema,
  VentureFeedQuery,
  VentureParamsSchema,
  VentureSchema,
  VentureSummarySchema,
} from './ventures.schema';

const tags = ['Ventures'];

export const listVenturesRoute = createRoute({
  method: 'get',
  path: '/ventures',
  tags,
  summary: 'Browse and search public ventures',
  description:
    'Projects whose visibility is `public`, newest first, for any signed-in user. `q` ' +
    'searches name and description, forgives typos and puts the best match first. `workspaceId` is set only when the caller is on the team.',
  request: { query: ListVenturesQuery },
  responses: {
    200: jsonResponse(pagedEnvelope(VentureSummarySchema), 'Public ventures'),
    ...errorResponses(429),
  },
});

export const ventureFeedRoute = createRoute({
  method: 'get',
  path: '/ventures/feed',
  tags,
  summary: 'Timeline of public ventures and their open calls',
  description:
    'New public venture pages and open calls on public ventures, newest first. Pass ' +
    '`meta.nextCursor` back as `cursor` for older posts.',
  request: { query: VentureFeedQuery },
  responses: {
    200: jsonResponse(cursorEnvelope(VentureFeedItemSchema), 'Timeline'),
    ...errorResponses(429),
  },
});

export const getVentureRoute = createRoute({
  method: 'get',
  path: '/ventures/{projectId}',
  tags,
  summary: 'Get a public venture with its open calls',
  request: { params: VentureParamsSchema },
  responses: {
    200: jsonResponse(envelope(VentureSchema), 'Public venture'),
    ...errorResponses(404, 429),
  },
});

export const venturesRouter = createRouter()
  .openapi(listVenturesRoute, controller.list)
  // Before /ventures/{projectId}, which would read "feed" as an id.
  .openapi(ventureFeedRoute, controller.feed)
  .openapi(getVentureRoute, controller.get);
