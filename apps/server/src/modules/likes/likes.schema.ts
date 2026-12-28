import { z } from '@hono/zod-openapi';
import { postRefSchema, SAVED_KINDS } from '@begin/validators';

export const LikeBodySchema = postRefSchema.openapi('LikeBody');
export const LikeParamsSchema = postRefSchema;

export const LikeSchema = z
  .object({
    kind: z.enum(SAVED_KINDS),
    targetId: z.string(),
    likedAt: z.string(),
  })
  .openapi('Like');
