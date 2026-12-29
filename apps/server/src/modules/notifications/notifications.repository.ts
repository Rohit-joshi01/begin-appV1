import { notification, notificationPreference, type Executor } from '@begin/db';
import type { NotificationType } from '@begin/validators';
import { and, count, desc, eq, isNull, sql } from 'drizzle-orm';
import { pageOffset } from '../../lib/pagination';
import { insertionOrder } from '../../lib/sql';
import type { NotificationRow, NotifyInput } from './notifications.types';

export async function listForUser(
  db: Executor,
  userId: string,
  opts: { page: number; pageSize: number; unreadOnly: boolean },
): Promise<{ items: NotificationRow[]; total: number }> {
  const where = and(
    eq(notification.userId, userId),
    opts.unreadOnly ? isNull(notification.readAt) : undefined,
  );
  const [items, [totalRow]] = await Promise.all([
    db
      .select()
      .from(notification)
      .where(where)
      .orderBy(desc(notification.createdAt), desc(insertionOrder(notification)))
      .limit(opts.pageSize)
      .offset(pageOffset(opts.page, opts.pageSize)),
    db.select({ total: count() }).from(notification).where(where),
  ]);
  return { items, total: totalRow?.total ?? 0 };
}

/** Scoped by user id so one user can never mark another user's notification. */
export async function markRead(
  db: Executor,
  userId: string,
  id: string,
): Promise<NotificationRow | undefined> {
  const [row] = await db
    .update(notification)
    .set({ readAt: sql`coalesce(${notification.readAt}, ${Date.now()})` })
    .where(and(eq(notification.id, id), eq(notification.userId, userId)))
    .returning();
  return row;
}

/** An invitation that was answered is no longer news. */
export async function markInvitationRead(
  db: Executor,
  userId: string,
  invitationId: string,
): Promise<void> {
  await db
    .update(notification)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(notification.userId, userId),
        eq(notification.type, 'workspace_invitation'),
        sql`json_extract(${notification.data}, '$.invitationId') = ${invitationId}`,
        isNull(notification.readAt),
      ),
    );
}

export async function markAllRead(db: Executor, userId: string): Promise<number> {
  const rows = await db
    .update(notification)
    .set({ readAt: new Date() })
    .where(and(eq(notification.userId, userId), isNull(notification.readAt)))
    .returning({ id: notification.id });
  return rows.length;
}

export async function insert(db: Executor, input: NotifyInput): Promise<NotificationRow> {
  const [row] = await db
    .insert(notification)
    .values({
      userId: input.userId,
      type: input.type,
      title: input.title,
      body: input.body ?? null,
      data: input.data ?? null,
    })
    .returning();
  if (!row) throw new Error('Notification insert returned no row');
  return row;
}

export function listPreferences(db: Executor, userId: string) {
  return db
    .select({
      type: notificationPreference.type,
      inApp: notificationPreference.inApp,
      email: notificationPreference.email,
    })
    .from(notificationPreference)
    .where(eq(notificationPreference.userId, userId));
}

export async function findPreference(db: Executor, userId: string, type: NotificationType) {
  const [row] = await db
    .select({ inApp: notificationPreference.inApp, email: notificationPreference.email })
    .from(notificationPreference)
    .where(and(eq(notificationPreference.userId, userId), eq(notificationPreference.type, type)))
    .limit(1);
  return row;
}

export async function upsertPreference(
  db: Executor,
  userId: string,
  pref: { type: NotificationType; inApp: boolean; email: boolean },
): Promise<void> {
  await db
    .insert(notificationPreference)
    .values({ userId, ...pref })
    .onConflictDoUpdate({
      target: [notificationPreference.userId, notificationPreference.type],
      set: { inApp: pref.inApp, email: pref.email, updatedAt: new Date() },
    });
}
