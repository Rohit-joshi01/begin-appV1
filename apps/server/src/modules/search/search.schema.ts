import { z } from '@hono/zod-openapi';

export const SearchTermsSchema = z
  .object({ people: z.array(z.string()), ventures: z.array(z.string()) })
  .openapi('SearchTerms');
