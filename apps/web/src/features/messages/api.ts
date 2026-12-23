import type { ApiClient } from '~/lib/api';
import { unwrapPage } from '~/lib/api-error';
import { unwrap } from '~/lib/api-error';
import type { Notification, TaskComment } from '~/types/api';
import type { Ask } from '../ventures/api';

/**
 * Messages are the conversation on each open call (task comments), which venture members
 * can read and write. Direct messages between any two students have no endpoint yet.
 */
export async function fetchComments(api: ApiClient, taskId: string): Promise<TaskComment[]> {
  const { items } = await unwrapPage(
    api.api.v1.tasks[':taskId'].comments.$get({ param: { taskId }, query: { pageSize: '100' } }),
  );
  return items;
}

export async function sendComment(
  api: ApiClient,
  taskId: string,
  body: string,
): Promise<TaskComment> {
  return unwrap(
    api.api.v1.tasks[':taskId'].comments.$post({ param: { taskId }, json: { body: body.trim() } }),
  );
}

export interface Thread {
  ask: Ask;
  last: TaskComment | null;
  count: number;
  unread: number;
}

export async function fetchThreads(
  api: ApiClient,
  asks: readonly Ask[],
  notifications: readonly Notification[],
): Promise<Thread[]> {
  const threads = await Promise.all(
    asks.map(async (ask) => {
      const comments = await fetchComments(api, ask.id);
      const unread = notifications.filter(
        (n) => n.type === 'task_commented' && !n.readAt && n.data?.taskId === ask.id,
      ).length;
      return { ask, last: comments[comments.length - 1] ?? null, count: comments.length, unread };
    }),
  );
  return threads
    .filter((t) => t.count > 0 || t.ask.assignees.length > 0)
    .sort((a, b) =>
      (b.last?.createdAt ?? b.ask.createdAt).localeCompare(a.last?.createdAt ?? a.ask.createdAt),
    );
}
