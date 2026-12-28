import { z } from '@hono/zod-openapi';
import { SAVED_KINDS, saveItemSchema } from '@begin/validators';

export const SaveItemBodySchema = saveItemSchema.openapi('SaveItemBody');
export const SavedItemParamsSchema = saveItemSchema;

export const SavedItemSchema = z
  .object({
    kind: z.enum(SAVED_KINDS),
    targetId: z.string(),
    savedAt: z.string(),
    title: z.string(),
    description: z.string().nullable(),
    ventureId: z.string(),
    ventureName: z.string(),
    workspaceId: z.string().nullable(),
    open: z.boolean().nullable(),
  })
  .openapi('SavedItem');
