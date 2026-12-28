import { useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useApi } from '~/app/providers/ApiProvider';
import { ApiError, describeError } from '~/lib/api-error';
import type { ApiClient } from '~/lib/api';
import { queries } from '~/lib/queries';
import { qk } from '~/lib/query-keys';
import { useLocal, useUi } from '~/stores/StoresProvider';
import type { Venture } from '../ventures/api';
import { saveItem, savedKey, unsaveItem, type SavedItem, type SaveTarget } from './api';

interface Toggle extends SaveTarget {
  on: boolean;
}

const TOGGLE_KEY = ['saved', 'toggle'] as const;

/**
 * Saved posts on your account: whether a post is saved, and a toggle for its Save button.
 * The button flips at once; the list in the cache is updated when the server answers.
 */
export function useSaved() {
  const api = useApi();
  const qc = useQueryClient();
  const toast = useUi((s) => s.toast);
  const saved = useQuery(queries.saved(api));
  const pending = useMutationState({
    filters: { mutationKey: TOGGLE_KEY, status: 'pending' },
    select: (m) => m.state.variables as Toggle,
  });

  const mutation = useMutation({
    mutationKey: TOGGLE_KEY,
    mutationFn: async ({ on, ...target }: Toggle) =>
      on ? saveItem(api, target) : unsaveItem(api, target).then(() => null),
    onSuccess: (item, toggle) => {
      const key = savedKey(toggle);
      qc.setQueryData<SavedItem[]>(qk.saved, (list = []) => {
        const rest = list.filter((s) => savedKey(s) !== key);
        return item ? [item, ...rest] : rest;
      });
      toast(toggle.on ? 'Saved. Find it in Settings, under Saved.' : 'Removed from saved', 'info');
    },
    onError: (error) => toast(describeError(error), 'error'),
  });

  const keys = new Set((saved.data ?? []).map(savedKey));
  function isSaved(target: SaveTarget): boolean {
    const key = savedKey(target);
    const last = pending.findLast((t) => savedKey(t) === key);
    return last ? last.on : keys.has(key);
  }

  return {
    query: saved,
    isSaved,
    toggle: ({ kind, targetId }: SaveTarget) => {
      mutation.mutate({ kind, targetId, on: !isSaved({ kind, targetId }) });
    },
  };
}

let moving = false;

/** Old device-only save keys, turned into account saves where the post can still be found. */
function targetsFor(key: string, ventures: readonly Venture[]): SaveTarget[] {
  const [prefix, id] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
  if (prefix === 'ask') return [{ kind: 'ask', targetId: id }];
  if (prefix === 'venture') {
    const projectId = ventures.find((v) => v.id === id)?.projectId;
    return projectId ? [{ kind: 'venture', targetId: projectId }] : [];
  }
  // A timeline post is an open call (task id) or a new venture (project id).
  if (prefix === 'post') {
    return [
      { kind: 'ask', targetId: id },
      { kind: 'venture', targetId: id },
    ];
  }
  return [];
}

const isPermanent = (status: number) =>
  status >= 400 && status < 500 && status !== 401 && status !== 429;

async function moveOne(api: ApiClient, targets: readonly SaveTarget[]): Promise<boolean> {
  for (const target of targets) {
    try {
      await saveItem(api, target);
      return true;
    } catch (error) {
      // Refused for good (gone, hidden, the other kind of post, a malformed key): drop it.
      // Signed out, rate limited, offline or a server error: try again on a later visit.
      if (!(error instanceof ApiError && isPermanent(error.status))) throw error;
    }
  }
  return false;
}

/**
 * Posts saved in this browser before saves moved to the account. Once, after the local store
 * loads, they are saved to the account and dropped from the browser.
 */
export function useMoveLocalSaves(ventures: readonly Venture[] | undefined) {
  const api = useApi();
  const qc = useQueryClient();
  const local = useLocal((s) => s.saved);
  const forgetSaved = useLocal((s) => s.forgetSaved);
  const keys = Object.keys(local).filter((k) => /^(ask|venture|post):/.test(k));
  const ready = ventures !== undefined && keys.length > 0;

  useEffect(() => {
    if (!ready || moving) return;
    moving = true;
    const done: string[] = [];
    void (async () => {
      try {
        for (const key of keys) {
          await moveOne(api, targetsFor(key, ventures));
          done.push(key);
        }
      } catch {
        // Offline or the server is down; what is left moves on a later visit.
      } finally {
        forgetSaved(done);
        moving = false;
        if (done.length) await qc.invalidateQueries({ queryKey: qk.saved });
      }
    })();
    // `keys` is derived from `local`; re-run only when the local saves change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, local, api, qc, forgetSaved]);
}
