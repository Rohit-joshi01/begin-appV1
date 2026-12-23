import { z } from '@hono/zod-openapi';
import {
  listNotificationsQuerySchema,
  NOTIFICATION_TYPES,
  updateNotificationPreferencesSchema,
} from '@begin/validators';
import { uuidParam } from '../../lib/openapi';

export const NotificationSchema = z
  .object({
    id: z.string(),
    type: z.enum(NOTIFICATION_TYPES),
    title: z.string(),
    body: z.string().nullable(),
    data: z.record(z.string(), z.string()).nullable(),
    readAt: z.string().nullable(),
    createdAt: z.string(),
  })
  .openapi('Notification');

export const NotificationPreferenceSchema = z
  .object({ type: z.enum(NOTIFICATION_TYPES), inApp: z.boolean(), email: z.boolean() })
  .openapi('NotificationPreference');

export const ListNotificationsQuery = listNotificationsQuerySchema;
export const UpdatePreferencesBodySchema = updateNotificationPreferencesSchema.openapi(
  'UpdateNotificationPreferencesBody',
);
export const NotificationIdParamsSchema = z.object({
  notificationId: uuidParam('notificationId'),
});
export const MarkAllReadResultSchema = z.object({ updated: z.number().int() });
