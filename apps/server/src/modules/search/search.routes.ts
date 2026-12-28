import { createRoute } from '@hono/zod-openapi';
import { createRouter, envelope, errorResponses, jsonResponse } from '../../lib/openapi';
import * as controller from './search.controller';
import { SearchTermsSchema } from './search.schema';

export const searchTermsRoute = createRoute({
  method: 'get',
  path: '/search/terms',
  tags: ['Search'],
  summary: 'Terms to suggest while someone types a search',
  description:
    'Names, skills, interests, fields of study and venture topics the caller can find, most ' +
    'common first. Fetched once; the client completes words from it without another request.',
  responses: {
    200: jsonResponse(envelope(SearchTermsSchema), 'Search terms'),
    ...errorResponses(429),
  },
});

export const searchRouter = createRouter().openapi(searchTermsRoute, controller.terms);
