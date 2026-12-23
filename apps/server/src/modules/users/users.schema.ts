import { z } from '@hono/zod-openapi';
import { updateUserSchema } from '@begin/validators';
import { uuidParam } from '../../lib/openapi';

export const CurrentUserSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    emailVerified: z.boolean(),
    image: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .openapi('CurrentUser');

/** What other users may see. Never includes email or auth data. */
export const PublicUserSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    image: z.string().nullable(),
    createdAt: z.string(),
  })
  .openapi('PublicUser');

export const UpdateUserBodySchema = updateUserSchema.openapi('UpdateUserBody');

export const UserIdParamsSchema = z.object({ userId: uuidParam('userId') });
