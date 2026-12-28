import { z } from 'zod';
import { idSchema } from './common';
import { SAVED_KINDS } from './enums';

/** Save a venture (by its project id) or an ask (by its task id) to your account. */
export const saveItemSchema = z.object({
  kind: z.enum(SAVED_KINDS),
  targetId: idSchema,
});
export type SaveItemInput = z.infer<typeof saveItemSchema>;

/** A feed post: a venture (by its project id) or an ask (by its task id). Liked like it is saved. */
export const postRefSchema = saveItemSchema;
export type PostRef = SaveItemInput;
