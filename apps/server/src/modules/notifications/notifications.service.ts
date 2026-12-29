import type { Database, Executor } from '@begin/db';
import {
  NOTIFICATION_TYPES,
  type ListNotificationsQuery,
  type UpdateNotificationPreferencesInput,
} from '@begin/validators';
import { notFound } from '../../lib/errors';
import { buildPageMeta, type Page } from '../../lib/pagination';
import * as repo from './notifications.repository';
import type {
  NotificationPreferenceView,
  NotificationRow,
  NotifyInput,
} from './notifications.types';

export const DEFAULT_PREFERENCE = { inApp: true, email: false } as const;

export async function listNotifications(
  db: Database,
  userId: string,
  query: ListNotificationsQuery,
): Promise<Page<NotificationRow>> {
  const { items, total } = await repo.listForUser(db, userId, {
    page: query.page,
    pageSize: query.pageSize,
    unreadOnly: query.unreadOnly === 'true',
  });
  return { items, meta: buildPageMeta(query.page, query.pageSize, total) };
}

export async function markAsRead(db: Database, userId: string, id: string) {
  const row = await repo.markRead(db, userId, id);
  if (!row) throw notFound('Notification');
  return row;
}

export async function markAllAsRead(db: Database, userId: string) {
  return { updated: await repo.markAllRead(db, userId) };
}

export const markInvitationRead = repo.markInvitationRead;

/** Returns one entry per notification type, filling in defaults for unset types. */
export async function getPreferences(
  db: Executor,
  userId: string,
): Promise<NotificationPreferenceView[]> {
  const stored = new Map((await repo.listPreferences(db, userId)).map((p) => [p.type, p]));
  return NOTIFICATION_TYPES.map((type) => {
    const p = stored.get(type);
    return {
      type,
      inApp: p?.inApp ?? DEFAULT_PREFERENCE.inApp,
      email: p?.email ?? DEFAULT_PREFERENCE.email,
    };
  });
}

export async function updatePreferences(
  db: Database,
  userId: string,
  input: UpdateNotificationPreferencesInput,
): Promise<NotificationPreferenceView[]> {
  const current = new Map((await getPreferences(db, userId)).map((p) => [p.type, p]));
  await db.transaction(async (tx) => {
    for (const change of input.preferences) {
      const base = current.get(change.type) ?? { type: change.type, ...DEFAULT_PREFERENCE };
      await repo.upsertPreference(tx, userId, {
        type: change.type,
        inApp: change.inApp ?? base.inApp,
        email: change.email ?? base.email,
      });
    }
  });
  return getPreferences(db, userId);
}

/**
 * Creates an in-app notification unless the recipient turned that type off.
 * Email delivery is a future integration; the preference is stored now.
 */
export async function notify(db: Executor, input: NotifyInput): Promise<NotificationRow | null> {
  const pref = await repo.findPreference(db, input.userId, input.type);
  if (pref && !pref.inApp) return null;
  return repo.insert(db, input);
}
