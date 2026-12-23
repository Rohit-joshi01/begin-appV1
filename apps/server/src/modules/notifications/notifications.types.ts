import type { notification } from '@begin/db';
import type { NotificationType } from '@begin/validators';

export type NotificationRow = typeof notification.$inferSelect;

export interface NotificationPreferenceView {
  type: NotificationType;
  inApp: boolean;
  email: boolean;
}

export interface NotifyInput {
  userId: string;
  type: NotificationType;
  title: string;
  body?: string | null;
  data?: Record<string, string>;
}
