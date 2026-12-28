import { notification, postLike, type Executor } from '@begin/db';
import type { SavedKind } from '@begin/validators';
import { and, desc, eq, sql } from 'drizzle-orm';

/** Enough to mark every heart on a long feed; older likes simply show as not liked. */
export const LIKES_LIMIT = 500;

export async function listForUser(db: Executor, userId: string) {
  return db
    .select({ kind: postLike.kind, targetId: postLike.targetId, createdAt: postLike.createdAt })
    .from(postLike)
    .where(eq(postLike.userId, userId))
    .orderBy(desc(postLike.createdAt), desc(postLike.id))
    .limit(LIKES_LIMIT);
}

export async function find(db: Executor, userId: string, kind: SavedKind, targetId: string) {
  const [row] = await db
    .select()
    .from(postLike)
    .where(
      and(eq(postLike.userId, userId), eq(postLike.kind, kind), eq(postLike.targetId, targetId)),
    )
    .limit(1);
  return row;
}

/** Likes once. Returns whether this call added the like (false if it was already there). */
export async function insert(
  db: Executor,
  userId: string,
  kind: SavedKind,
  targetId: string,
): Promise<boolean> {
  const added = await db
    .insert(postLike)
    .values({ userId, kind, targetId })
    .onConflictDoNothing({ target: [postLike.userId, postLike.kind, postLike.targetId] })
    .returning({ id: postLike.id });
  return added.length > 0;
}

export async function remove(db: Executor, userId: string, kind: SavedKind, targetId: string) {
  await db
    .delete(postLike)
    .where(
      and(eq(postLike.userId, userId), eq(postLike.kind, kind), eq(postLike.targetId, targetId)),
    );
}

/** Whether `recipientId` was already told that `actorId` liked this post. */
export async function wasNotified(
  db: Executor,
  recipientId: string,
  actorId: string,
  targetId: string,
): Promise<boolean> {
  const [row] = await db
    .select({ id: notification.id })
    .from(notification)
    .where(
      and(
        eq(notification.userId, recipientId),
        eq(notification.type, 'post_liked'),
        sql`json_extract(${notification.data}, '$.actorId') = ${actorId}`,
        sql`json_extract(${notification.data}, '$.targetId') = ${targetId}`,
      ),
    )
    .limit(1);
  return Boolean(row);
}
