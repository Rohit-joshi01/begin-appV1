import { useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from '~/app/providers/ApiProvider';
import { describeError } from '~/lib/api-error';
import { queries } from '~/lib/queries';
import { qk } from '~/lib/query-keys';
import { useUi } from '~/stores/StoresProvider';
import { savedKey } from '../saved/api';
import { likePost, unlikePost, type Like, type LikeTarget } from './api';

interface Toggle extends LikeTarget {
  on: boolean;
}

const TOGGLE_KEY = ['likes', 'toggle'] as const;

/**
 * Likes on your account: whether you liked a post, and a toggle for its heart. The heart flips
 * at once; the server notifies the post's creator.
 */
export function useLikes() {
  const api = useApi();
  const qc = useQueryClient();
  const toast = useUi((s) => s.toast);
  const likes = useQuery(queries.likes(api));
  const pending = useMutationState({
    filters: { mutationKey: TOGGLE_KEY, status: 'pending' },
    select: (m) => m.state.variables as Toggle,
  });

  const mutation = useMutation({
    mutationKey: TOGGLE_KEY,
    mutationFn: async ({ on, ...target }: Toggle) =>
      on ? likePost(api, target) : unlikePost(api, target).then(() => null),
    onSuccess: (like, toggle) => {
      const key = savedKey(toggle);
      qc.setQueryData<Like[]>(qk.likes, (list = []) => {
        const rest = list.filter((l) => savedKey(l) !== key);
        return like ? [like, ...rest] : rest;
      });
    },
    onError: (error) => toast(describeError(error), 'error'),
  });

  const keys = new Set((likes.data ?? []).map(savedKey));
  function isLiked(target: LikeTarget): boolean {
    const key = savedKey(target);
    const last = pending.findLast((t) => savedKey(t) === key);
    return last ? last.on : keys.has(key);
  }

  return {
    isLiked,
    toggle: ({ kind, targetId }: LikeTarget) => {
      mutation.mutate({ kind, targetId, on: !isLiked({ kind, targetId }) });
    },
  };
}
