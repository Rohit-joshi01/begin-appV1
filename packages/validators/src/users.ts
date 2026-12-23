import { z } from 'zod';
import { nameSchema, requireAtLeastOneField } from './common';

export const updateUserSchema = requireAtLeastOneField(
  z.object({
    name: nameSchema.optional(),
    image: z
      .url({ protocol: /^https$/ })
      .max(2048)
      .nullable()
      .optional(),
  }),
);
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
