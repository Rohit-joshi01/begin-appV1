/**
 * Likes on feed posts. Anyone may like a post they can see (their own teams' posts, and public
 * ventures and their open calls); the post's creator gets one `post_liked` notification per
 * person, however often that person unlikes and likes again. Liking your own post notifies no one.
 */
import type { Database } from '@begin/db';
import type { PostRef } from '@begin/validators';
import type { CurrentUser } from '../../lib/context';
import { notFound } from '../../lib/errors';
import { notify } from '../notifications/notifications.service';
import { findVisiblePost, type PostView } from '../saved/saved.service';
import * as repo from './likes.repository';

export interface LikeView {
  kind: PostRef['kind'];
  targetId: string;
  likedAt: string;
}

const toView = (r: { kind: PostRef['kind']; targetId: string; createdAt: Date }): LikeView => ({
  kind: r.kind,
  targetId: r.targetId,
  likedAt: r.createdAt.toISOString(),
});

/** The posts you liked, newest first, so the feed can fill in its hearts. */
export async function listLikes(db: Database, userId: string): Promise<LikeView[]> {
  return (await repo.listForUser(db, userId)).map(toView);
}

function likedTitle(actorName: string, post: PostView): string {
  return post.kind === 'ask'
    ? `${actorName} liked your ask: ${post.title}`
    : `${actorName} liked ${post.ventureName}`;
}

async function tellOwner(db: Database, actor: CurrentUser, post: PostView): Promise<void> {
  const ownerId = post.ownerId;
  if (!ownerId || ownerId === actor.id) return;
  if (await repo.wasNotified(db, ownerId, actor.id, post.targetId)) return;
  await notify(db, {
    userId: ownerId,
    type: 'post_liked',
    title: likedTitle(actor.name, post),
    data: {
      kind: post.kind,
      targetId: post.targetId,
      actorId: actor.id,
      ventureId: post.ventureId,
      workspaceId: post.teamId,
    },
  });
}

/** Likes a post you can see (idempotent); anything else is a 404, so ids cannot be probed. */
export async function likePost(
  db: Database,
  actor: CurrentUser,
  input: PostRef,
): Promise<LikeView> {
  const post = await findVisiblePost(db, actor.id, input);
  if (!post) throw notFound(input.kind === 'ask' ? 'Ask' : 'Venture');
  if (await repo.insert(db, actor.id, input.kind, input.targetId)) {
    await tellOwner(db, actor, post);
  }
  const row = await repo.find(db, actor.id, input.kind, input.targetId);
  if (!row) throw notFound(input.kind === 'ask' ? 'Ask' : 'Venture');
  return toView(row);
}

/** Takes a like back. Idempotent; the owner's notification stays. */
export async function unlikePost(db: Database, userId: string, input: PostRef): Promise<void> {
  await repo.remove(db, userId, input.kind, input.targetId);
}
