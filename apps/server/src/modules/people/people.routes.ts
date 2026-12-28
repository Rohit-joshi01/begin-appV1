import { createRoute } from '@hono/zod-openapi';
import {
  createRouter,
  envelope,
  errorResponses,
  jsonResponse,
  pagedEnvelope,
} from '../../lib/openapi';
import { ProfileSchema } from '../profiles/profiles.schema';
import * as controller from './people.controller';
import { PersonParamsSchema, PersonSummarySchema, SearchPeopleQuery } from './people.schema';

const tags = ['People'];

export const searchPeopleRoute = createRoute({
  method: 'get',
  path: '/people',
  tags,
  summary: 'Browse and search public profiles',
  description:
    '`q` searches name, username, skills, interests, headline, bio and location, forgives typos ' +
    'and puts the best match first. `skills` and `interests` are comma-separated; ' +
    'every listed value must be present on a profile.',
  request: { query: SearchPeopleQuery },
  responses: {
    200: jsonResponse(pagedEnvelope(PersonSummarySchema), 'People'),
    ...errorResponses(),
  },
});

export const getPersonRoute = createRoute({
  method: 'get',
  path: '/people/{userId}',
  tags,
  summary: "Get a person's public profile",
  request: { params: PersonParamsSchema },
  responses: {
    200: jsonResponse(envelope(ProfileSchema), 'Profile'),
    ...errorResponses(404),
  },
});

export const peopleRouter = createRouter()
  .openapi(searchPeopleRoute, controller.search)
  .openapi(getPersonRoute, controller.get);
