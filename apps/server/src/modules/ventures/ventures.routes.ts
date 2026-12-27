import { createRoute } from '@hono/zod-openapi';
import {
  createRouter,
  envelope,
  errorResponses,
  jsonResponse,
  pagedEnvelope,
} from '../../lib/openapi';
import * as controller from './ventures.controller';
import {
  ListVenturesQuery,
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
    'Projects whose visibility is `public`, newest first, for any signed-in user. `q` matches ' +
    'name and description. `workspaceId` is set only when the caller is on the team.',
  request: { query: ListVenturesQuery },
  responses: {
    200: jsonResponse(pagedEnvelope(VentureSummarySchema), 'Public ventures'),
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
  .openapi(getVentureRoute, controller.get);
