import type { ServerEvent } from '@begin/validators';
import type { AppContext } from './context';
import { describeForLog } from './errors';

/**
 * Pushes a change to connected clients after it was committed. A failed push does not undo
 * the write (clients resynchronise over REST when they reconnect), but it is always logged.
 */
export async function broadcast(c: AppContext, userIds: readonly string[], event: ServerEvent) {
  if (userIds.length === 0) return;
  try {
    await c.var.realtime.publish(userIds, event);
  } catch (error) {
    console.error(
      JSON.stringify({
        level: 'error',
        event: 'realtime.publish_failed',
        type: event.type,
        requestId: c.get('requestId'),
        ...describeForLog(error),
      }),
    );
  }
}

/** Tells both people in each conversation that its message request was accepted. */
export async function announceAcceptedRequests(
  c: AppContext,
  changes: readonly { id: string; memberIds: string[] }[],
): Promise<void> {
  await Promise.all(
    changes.map((change) =>
      broadcast(c, change.memberIds, {
        type: 'conversation:updated',
        data: { conversationId: change.id, reason: 'request_accepted' },
      }),
    ),
  );
}
