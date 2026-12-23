import type { z } from 'zod';

/** First error message per top-level field, for showing under inputs. */
export function fieldErrors<T extends z.ZodType>(
  schema: T,
  values: unknown,
): { data: z.infer<T> | null; errors: Record<string, string> } {
  const result = schema.safeParse(values);
  if (result.success) return { data: result.data, errors: {} };
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? '_');
    errors[key] ??= issue.message;
  }
  return { data: null, errors };
}
