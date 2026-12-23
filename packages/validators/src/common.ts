import { z } from 'zod';

export const idSchema = z.uuid({ error: 'Must be a valid id' });

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export const sortOrderSchema = z.enum(['asc', 'desc']).default('desc');

/** Query-string boolean. Kept as an enum (not a transform) so it documents cleanly in OpenAPI. */
export const booleanQuerySchema = z.enum(['true', 'false']);

export const searchQuerySchema = z.string().trim().min(1).max(100);

export const isoDateTimeSchema = z.iso.datetime({ offset: true });

export const nameSchema = z.string().trim().min(1).max(100);
export const descriptionSchema = z.string().trim().max(2000);

export const slugSchema = z
  .string()
  .trim()
  .min(3)
  .max(48)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and single hyphens');

/** Rejects an empty PATCH body so "update nothing" requests fail validation. */
export function requireAtLeastOneField<T extends z.ZodObject>(schema: T) {
  return schema.refine((value) => Object.values(value).some((v) => v !== undefined), {
    error: 'Provide at least one field to update',
  });
}
