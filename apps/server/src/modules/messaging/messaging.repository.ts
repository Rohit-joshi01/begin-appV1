import {
  connection,
  conversation,
  conversationMember,
  message,
  user,
  userProfile,
  workspaceMember,
  type Executor,
} from '@begin/db';
import type { ConversationBox, ConversationRequestStatus } from '@begin/validators';
import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  lt,
  ne,
  or,
  sql,
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import type { Cursor } from '../../lib/cursor';
import { containsText } from '../../lib/sql';
import type {
  ConversationListRow,
  Membership,
  MemberWithUser,
  MessageRow,
} from './messaging.types';

/** Activity time used to order conversations: the last message, else creation. */
const activityAt = sql<number>`coalesce(${conversation.lastMessageAt}, ${conversation.createdAt})`;

/** Messages strictly before the cursor in `(createdAt DESC, id DESC)` order. */
function beforeMessage(cursor: Cursor) {
  const at = new Date(cursor.at);
  return or(lt(message.createdAt, at), and(eq(message.createdAt, at), lt(message.id, cursor.id)));
}

export async function findMembership(
  db: Executor,
  conversationId: string,
  userId: string,
): Promise<Membership | undefined> {
  const [row] = await db
    .select({ conversation, member: conversationMember })
    .from(conversationMember)
    .innerJoin(conversation, eq(conversation.id, conversationMember.conversationId))
    .where(
      and(
        eq(conversationMember.conversationId, conversationId),
        eq(conversationMember.userId, userId),
      ),
    )
    .limit(1);
  return row;
}

export async function findConversationByDirectKey(db: Executor, directKey: string) {
  const [row] = await db
    .select()
    .from(conversation)
    .where(eq(conversation.directKey, directKey))
    .limit(1);
  return row;
}

/** Ids among `userIds` that belong to people who finished onboarding (have a profile). */
export async function existingPeople(db: Executor, userIds: readonly string[]): Promise<string[]> {
  if (userIds.length === 0) return [];
  const rows = await db
    .select({ id: userProfile.userId })
    .from(userProfile)
    .where(inArray(userProfile.userId, [...userIds]));
  return rows.map((r) => r.id);
}

/** Name and picture of someone who finished onboarding. */
export async function findPerson(db: Executor, userId: string) {
  const [row] = await db
    .select({ userId: user.id, name: user.name, image: user.image })
    .from(user)
    .innerJoin(userProfile, eq(userProfile.userId, user.id))
    .where(eq(user.id, userId))
    .limit(1);
  return row;
}

/** Whether this person already made a group with this name after `since`. */
export async function groupCreatedSince(
  db: Executor,
  ownerId: string,
  name: string,
  since: Date,
): Promise<boolean> {
  const [row] = await db
    .select({ id: conversation.id })
    .from(conversationMember)
    .innerJoin(conversation, eq(conversation.id, conversationMember.conversationId))
    .where(
      and(
        eq(conversationMember.userId, ownerId),
        eq(conversation.type, 'group'),
        eq(conversation.createdById, ownerId),
        eq(conversation.name, name),
        gt(conversation.createdAt, since),
      ),
    )
    .limit(1);
  return row !== undefined;
}

export async function listMemberIds(db: Executor, conversationId: string): Promise<string[]> {
  const rows = await db
    .select({ userId: conversationMember.userId })
    .from(conversationMember)
    .where(eq(conversationMember.conversationId, conversationId));
  return rows.map((r) => r.userId);
}

export async function listMembers(
  db: Executor,
  conversationIds: readonly string[],
): Promise<MemberWithUser[]> {
  if (conversationIds.length === 0) return [];
  return db
    .select({
      conversationId: conversationMember.conversationId,
      userId: conversationMember.userId,
      name: user.name,
      image: user.image,
      role: conversationMember.role,
      joinedAt: conversationMember.joinedAt,
      lastReadAt: conversationMember.lastReadAt,
      lastDeliveredAt: conversationMember.lastDeliveredAt,
    })
    .from(conversationMember)
    .innerJoin(user, eq(user.id, conversationMember.userId))
    .where(inArray(conversationMember.conversationId, [...conversationIds]))
    .orderBy(asc(conversationMember.joinedAt), asc(conversationMember.userId));
}

export async function listConversationsForUser(
  db: Executor,
  userId: string,
  opts: { box: ConversationBox; cursor: Cursor | null; limit: number },
): Promise<ConversationListRow[]> {
  return db
    .select({
      conversation,
      lastReadAt: conversationMember.lastReadAt,
      mutedAt: conversationMember.mutedAt,
    })
    .from(conversationMember)
    .innerJoin(conversation, eq(conversation.id, conversationMember.conversationId))
    .where(
      and(
        eq(conversationMember.userId, userId),
        opts.box === 'direct' ? inDirect(userId) : inRequests(userId),
        opts.cursor
          ? or(
              lt(activityAt, opts.cursor.at),
              and(eq(activityAt, opts.cursor.at), lt(conversation.id, opts.cursor.id)),
            )
          : undefined,
      ),
    )
    .orderBy(desc(activityAt), desc(conversation.id))
    .limit(opts.limit + 1);
}

/**
 * Accepted conversations the caller should see. A direct chat nobody has written in yet shows
 * only to the person who opened it, so opening one tells the other person nothing.
 */
function inDirect(userId: string) {
  return and(
    eq(conversation.requestStatus, 'accepted'),
    or(
      eq(conversation.type, 'group'),
      isNotNull(conversation.lastMessageAt),
      eq(conversation.createdById, userId),
    ),
  );
}

/**
 * Message requests the caller should see: ones they sent (pending, or declined without being
 * told), and pending ones sent to them. A request appears only once its first message is sent,
 * so opening a chat and leaving without writing sends nothing.
 */
function inRequests(userId: string) {
  return and(
    ne(conversation.requestStatus, 'accepted'),
    isNotNull(conversation.lastMessageAt),
    or(eq(conversation.requestedById, userId), eq(conversation.requestStatus, 'pending')),
  );
}

export async function setRequest(
  db: Executor,
  conversationId: string,
  values: { requestStatus: ConversationRequestStatus; requestedById: string | null },
): Promise<void> {
  await db
    .update(conversation)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(conversation.id, conversationId));
}

/**
 * Accepts every message request among `directKeys` (people who just connected or joined the
 * same venture). Returns the conversations that changed, with their members, for broadcast.
 */
export async function acceptRequestsByKey(
  db: Executor,
  directKeys: readonly string[],
): Promise<{ id: string; memberIds: string[] }[]> {
  if (directKeys.length === 0) return [];
  const changed = await db
    .update(conversation)
    .set({ requestStatus: 'accepted', requestedById: null, updatedAt: new Date() })
    .where(
      and(
        inArray(conversation.directKey, [...directKeys]),
        ne(conversation.requestStatus, 'accepted'),
      ),
    )
    .returning({ id: conversation.id, directKey: conversation.directKey });
  return changed.map((c) => ({ id: c.id, memberIds: (c.directKey ?? '').split(':') }));
}

/** Whether two people have an accepted connection (`pairKey` as safety's `pairKeyFor`). */
export async function areConnected(db: Executor, pairKey: string): Promise<boolean> {
  const [row] = await db
    .select({ id: connection.id })
    .from(connection)
    .where(and(eq(connection.pairKey, pairKey), eq(connection.status, 'accepted')))
    .limit(1);
  return Boolean(row);
}

/** Whether two people are on the same venture team (workspace). */
export async function shareWorkspace(db: Executor, a: string, b: string): Promise<boolean> {
  const other = alias(workspaceMember, 'other_member');
  const [row] = await db
    .select({ id: workspaceMember.id })
    .from(workspaceMember)
    .innerJoin(other, eq(other.workspaceId, workspaceMember.workspaceId))
    .where(and(eq(workspaceMember.userId, a), eq(other.userId, b)))
    .limit(1);
  return Boolean(row);
}

/** Everyone else on a workspace, to accept message requests when someone joins it. */
export async function workspaceMemberIds(db: Executor, workspaceId: string): Promise<string[]> {
  const rows = await db
    .select({ userId: workspaceMember.userId })
    .from(workspaceMember)
    .where(eq(workspaceMember.workspaceId, workspaceId));
  return rows.map((r) => r.userId);
}

/** The newest message of each conversation, deleted ones included (shown as removed). */
export async function lastMessages(
  db: Executor,
  conversationIds: readonly string[],
): Promise<Map<string, MessageRow>> {
  if (conversationIds.length === 0) return new Map();
  const ranked = db
    .select({
      id: message.id,
      rank: sql<number>`row_number() over (partition by ${message.conversationId} order by ${message.createdAt} desc, ${message.id} desc)`.as(
        'rank',
      ),
    })
    .from(message)
    .where(inArray(message.conversationId, [...conversationIds]))
    .as('ranked');
  const rows = await db
    .select({ message })
    .from(message)
    .innerJoin(ranked, eq(ranked.id, message.id))
    .where(eq(ranked.rank, 1));
  return new Map(rows.map((r) => [r.message.conversationId, r.message]));
}

/** Messages from other people, not deleted, newer than the caller's read mark. */
export async function unreadCounts(
  db: Executor,
  userId: string,
  conversationIds: readonly string[],
): Promise<Map<string, number>> {
  if (conversationIds.length === 0) return new Map();
  const rows = await db
    .select({ conversationId: message.conversationId, unread: count() })
    .from(message)
    .innerJoin(
      conversationMember,
      and(
        eq(conversationMember.conversationId, message.conversationId),
        eq(conversationMember.userId, userId),
      ),
    )
    .where(
      and(
        inArray(message.conversationId, [...conversationIds]),
        isNull(message.deletedAt),
        or(isNull(message.senderId), ne(message.senderId, userId)),
        or(
          isNull(conversationMember.lastReadAt),
          gt(message.createdAt, conversationMember.lastReadAt),
        ),
      ),
    )
    .groupBy(message.conversationId);
  return new Map(rows.map((r) => [r.conversationId, r.unread]));
}

export async function listMessages(
  db: Executor,
  conversationId: string,
  opts: { cursor: Cursor | null; limit: number },
): Promise<MessageRow[]> {
  return db
    .select()
    .from(message)
    .where(
      and(
        eq(message.conversationId, conversationId),
        opts.cursor ? beforeMessage(opts.cursor) : undefined,
      ),
    )
    .orderBy(desc(message.createdAt), desc(message.id))
    .limit(opts.limit + 1);
}

export async function searchMessages(
  db: Executor,
  userId: string,
  opts: { q: string; conversationId: string | undefined; cursor: Cursor | null; limit: number },
): Promise<MessageRow[]> {
  const rows = await db
    .select({ message })
    .from(message)
    .innerJoin(
      conversationMember,
      and(
        eq(conversationMember.conversationId, message.conversationId),
        eq(conversationMember.userId, userId),
      ),
    )
    .where(
      and(
        isNull(message.deletedAt),
        containsText(message.content, opts.q),
        opts.conversationId ? eq(message.conversationId, opts.conversationId) : undefined,
        opts.cursor ? beforeMessage(opts.cursor) : undefined,
      ),
    )
    .orderBy(desc(message.createdAt), desc(message.id))
    .limit(opts.limit + 1);
  return rows.map((r) => r.message);
}

export async function findMessage(db: Executor, id: string): Promise<MessageRow | undefined> {
  const [row] = await db.select().from(message).where(eq(message.id, id)).limit(1);
  return row;
}

export async function findMessageByClientId(
  db: Executor,
  senderId: string,
  clientMessageId: string,
): Promise<MessageRow | undefined> {
  const [row] = await db
    .select()
    .from(message)
    .where(and(eq(message.senderId, senderId), eq(message.clientMessageId, clientMessageId)))
    .limit(1);
  return row;
}

/**
 * Raises a member's read mark to `at` (and its delivery mark with it). Only writes when the
 * mark actually moves forward, so repeated "read" events cost one no-op UPDATE.
 */
export async function advanceReadMark(
  db: Executor,
  conversationId: string,
  userId: string,
  at: Date,
): Promise<boolean> {
  const rows = await db
    .update(conversationMember)
    .set({
      lastReadAt: at,
      lastDeliveredAt: sql`max(coalesce(${conversationMember.lastDeliveredAt}, 0), ${at.getTime()})`,
    })
    .where(
      and(
        eq(conversationMember.conversationId, conversationId),
        eq(conversationMember.userId, userId),
        or(isNull(conversationMember.lastReadAt), lt(conversationMember.lastReadAt, at)),
      ),
    )
    .returning({ id: conversationMember.id });
  return rows.length > 0;
}

export async function advanceDeliveryMark(
  db: Executor,
  conversationId: string,
  userId: string,
  at: Date,
): Promise<boolean> {
  const rows = await db
    .update(conversationMember)
    .set({ lastDeliveredAt: at })
    .where(
      and(
        eq(conversationMember.conversationId, conversationId),
        eq(conversationMember.userId, userId),
        or(isNull(conversationMember.lastDeliveredAt), lt(conversationMember.lastDeliveredAt, at)),
      ),
    )
    .returning({ id: conversationMember.id });
  return rows.length > 0;
}

/**
 * Marks every conversation of `userId` delivered up to its latest message, where that
 * moves the mark forward. Returns the conversations that changed.
 */
export async function advanceAllDeliveryMarks(
  db: Executor,
  userId: string,
): Promise<{ conversationId: string; deliveredAt: Date }[]> {
  const latest = sql`(select ${conversation.lastMessageAt} from ${conversation} where ${conversation.id} = ${conversationMember.conversationId})`;
  const rows = await db
    .update(conversationMember)
    .set({ lastDeliveredAt: latest })
    .where(
      and(
        eq(conversationMember.userId, userId),
        sql`${latest} is not null`,
        or(
          isNull(conversationMember.lastDeliveredAt),
          sql`${conversationMember.lastDeliveredAt} < ${latest}`,
        ),
      ),
    )
    .returning({
      conversationId: conversationMember.conversationId,
      deliveredAt: conversationMember.lastDeliveredAt,
    });
  return rows.flatMap((r) =>
    r.deliveredAt ? [{ conversationId: r.conversationId, deliveredAt: r.deliveredAt }] : [],
  );
}

export async function membersOf(
  db: Executor,
  conversationIds: readonly string[],
): Promise<Map<string, string[]>> {
  const map = new Map<string, string[]>();
  if (conversationIds.length === 0) return map;
  const rows = await db
    .select({
      conversationId: conversationMember.conversationId,
      userId: conversationMember.userId,
    })
    .from(conversationMember)
    .where(inArray(conversationMember.conversationId, [...conversationIds]));
  for (const r of rows) map.set(r.conversationId, [...(map.get(r.conversationId) ?? []), r.userId]);
  return map;
}

/**
 * Of `candidates`, the users who share at least one conversation with `userId`. A message
 * request with no message in it doesn't count: opening one must not show if someone is online.
 */
export async function sharedConversationUsers(
  db: Executor,
  userId: string,
  candidates: readonly string[],
): Promise<string[]> {
  if (candidates.length === 0) return [];
  const mine = db
    .select({ id: conversationMember.conversationId })
    .from(conversationMember)
    .innerJoin(conversation, eq(conversation.id, conversationMember.conversationId))
    .where(
      and(
        eq(conversationMember.userId, userId),
        or(eq(conversation.requestStatus, 'accepted'), isNotNull(conversation.lastMessageAt)),
      ),
    );
  const rows = await db
    .selectDistinct({ userId: conversationMember.userId })
    .from(conversationMember)
    .where(
      and(
        inArray(conversationMember.userId, [...candidates]),
        inArray(conversationMember.conversationId, mine),
      ),
    );
  return rows.map((r) => r.userId);
}

export async function memberCount(db: Executor, conversationId: string): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(conversationMember)
    .where(eq(conversationMember.conversationId, conversationId));
  return row?.n ?? 0;
}
