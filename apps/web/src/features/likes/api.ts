import type { ApiClient } from '~/lib/api';
import { unwrap } from '~/lib/api-error';
import type { Like } from '~/types/api';
import type { SaveTarget } from '../saved/api';

export type { Like };
/** A feed post to like: a venture (its project id) or an ask (its task id), as for saves. */
export type LikeTarget = SaveTarget;

/** The posts you liked, newest first. */
export async function fetchLikes(api: ApiClient): Promise<Like[]> {
  return unwrap(api.api.v1.likes.$get());
}

/** Likes a post; its creator is notified the first time you do. */
export async function likePost(api: ApiClient, target: LikeTarget): Promise<Like> {
  return unwrap(api.api.v1.likes.$put({ json: target }));
}

export async function unlikePost(api: ApiClient, target: LikeTarget): Promise<void> {
  await unwrap(api.api.v1.likes[':kind'][':targetId'].$delete({ param: target }));
}
