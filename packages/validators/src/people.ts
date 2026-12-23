import { z } from 'zod';
import { paginationQuerySchema, searchQuerySchema } from './common';

/** Comma-separated list, e.g. `skills=react,design`. Values are matched case-insensitively. */
const csvSchema = z
  .string()
  .trim()
  .max(500)
  .regex(/^[^,]+(,[^,]+)*$/, 'Use a comma-separated list');

export const searchPeopleQuerySchema = paginationQuerySchema.extend({
  q: searchQuerySchema.optional(),
  skills: csvSchema.optional(),
  interests: csvSchema.optional(),
});
export type SearchPeopleQuery = z.infer<typeof searchPeopleQuerySchema>;

export function parseCsv(value: string | undefined): string[] {
  if (!value) return [];
  return [
    ...new Set(
      value
        .split(',')
        .map((v) => v.trim().toLowerCase())
        .filter(Boolean),
    ),
  ];
}
