import { z } from 'zod';
import { booleanQuerySchema, paginationQuerySchema } from './common';
import { NOTIFICATION_TYPES } from './enums';

export const listNotificationsQuerySchema = paginationQuerySchema.extend({
  unreadOnly: booleanQuerySchema.optional(),
});
export type ListNotificationsQuery = z.infer<typeof listNotificationsQuerySchema>;

export const updateNotificationPreferencesSchema = z.object({
  preferences: z
    .array(
      z
        .object({
          type: z.enum(NOTIFICATION_TYPES),
          inApp: z.boolean().optional(),
          email: z.boolean().optional(),
        })
        .refine((p) => p.inApp !== undefined || p.email !== undefined, {
          error: 'Set inApp or email',
        }),
    )
    .min(1)
    .max(NOTIFICATION_TYPES.length)
    .refine((list) => new Set(list.map((p) => p.type)).size === list.length, {
      error: 'Each notification type may appear only once',
    }),
});
export type UpdateNotificationPreferencesInput = z.infer<
  typeof updateNotificationPreferencesSchema
>;
