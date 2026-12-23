import { createRoute, z } from '@hono/zod-openapi';
import {
  createRouter,
  envelope,
  errorResponses,
  jsonBody,
  jsonResponse,
  pagedEnvelope,
} from '../../lib/openapi';
import * as controller from './notifications.controller';
import {
  ListNotificationsQuery,
  MarkAllReadResultSchema,
  NotificationIdParamsSchema,
  NotificationPreferenceSchema,
  NotificationSchema,
  UpdatePreferencesBodySchema,
} from './notifications.schema';

const tags = ['Notifications'];

export const listNotificationsRoute = createRoute({
  method: 'get',
  path: '/notifications',
  tags,
  summary: "List the current user's notifications (newest first)",
  request: { query: ListNotificationsQuery },
  responses: {
    200: jsonResponse(pagedEnvelope(NotificationSchema), 'Notifications'),
    ...errorResponses(),
  },
});

export const markReadRoute = createRoute({
  method: 'post',
  path: '/notifications/{notificationId}/read',
  tags,
  summary: 'Mark one notification as read',
  request: { params: NotificationIdParamsSchema },
  responses: {
    200: jsonResponse(envelope(NotificationSchema), 'Notification'),
    ...errorResponses(404),
  },
});

export const markAllReadRoute = createRoute({
  method: 'post',
  path: '/notifications/read-all',
  tags,
  summary: 'Mark all notifications as read',
  responses: {
    200: jsonResponse(envelope(MarkAllReadResultSchema), 'Number of notifications updated'),
    ...errorResponses(),
  },
});

export const getPreferencesRoute = createRoute({
  method: 'get',
  path: '/notifications/preferences',
  tags,
  summary: 'Get notification preferences for every type',
  responses: {
    200: jsonResponse(envelope(z.array(NotificationPreferenceSchema)), 'Preferences'),
    ...errorResponses(),
  },
});

export const updatePreferencesRoute = createRoute({
  method: 'put',
  path: '/notifications/preferences',
  tags,
  summary: 'Update notification preferences',
  request: jsonBody(UpdatePreferencesBodySchema),
  responses: {
    200: jsonResponse(envelope(z.array(NotificationPreferenceSchema)), 'Preferences'),
    ...errorResponses(),
  },
});

export const notificationsRouter = createRouter()
  .openapi(listNotificationsRoute, controller.list)
  .openapi(markAllReadRoute, controller.markAllRead)
  .openapi(getPreferencesRoute, controller.getPreferences)
  .openapi(updatePreferencesRoute, controller.updatePreferences)
  .openapi(markReadRoute, controller.markRead);
