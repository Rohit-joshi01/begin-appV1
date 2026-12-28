import { z } from '@hono/zod-openapi';
import { searchPeopleQuerySchema } from '@begin/validators';
import { uuidParam } from '../../lib/openapi';

export const PersonSummarySchema = z
  .object({
    userId: z.string(),
    username: z.string(),
    name: z.string(),
    image: z.string().nullable(),
    headline: z.string().nullable(),
    location: z.string().nullable(),
    allowsIntros: z.boolean(),
    skills: z.array(z.string()),
    interests: z.array(z.string()),
  })
  .openapi('PersonSummary');

export const SearchPeopleQuery = searchPeopleQuerySchema;
export const PersonParamsSchema = z.object({ userId: uuidParam('userId') });
