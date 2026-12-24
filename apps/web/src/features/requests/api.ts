import type { ApiClient } from '~/lib/api';
import { ApiError, describeError, unwrap, unwrapPage } from '~/lib/api-error';
import type { Invitation, Notification } from '~/types/api';
import type { Venture } from '../ventures/api';

/**
 * Requests are built on venture invitations, the API's real "ask to work together" flow:
 * - Received: `workspace_invitation` notifications addressed to the caller.
 * - Sent: pending invitations on ventures the caller owns or admins.
 * A person-to-person intro request has no endpoint yet (docs/frontend-integration.md).
 */
export async function fetchNotifications(api: ApiClient): Promise<Notification[]> {
  const { items } = await unwrapPage(api.api.v1.notifications.$get({ query: { pageSize: '100' } }));
  return items;
}

export function receivedRequests(notifications: readonly Notification[]): Notification[] {
  return notifications.filter((n) => n.type === 'workspace_invitation');
}

export interface SentRequest extends Invitation {
  ventureName: string;
}

export async function fetchSentRequests(
  api: ApiClient,
  ventures: readonly Venture[],
): Promise<SentRequest[]> {
  const managed = ventures.filter((v) => v.role === 'owner' || v.role === 'admin');
  const lists = await Promise.all(
    managed.map(async (v) => {
      const items = await unwrap(
        api.api.v1.workspaces[':workspaceId'].invitations.$get({ param: { workspaceId: v.id } }),
      );
      return items.map((i) => ({ ...i, ventureName: v.name }));
    }),
  );
  return lists.flat().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Accepting needs the invite code the venture shared, because only its hash is stored. */
export async function acceptRequest(
  api: ApiClient,
  token: string,
): Promise<{ workspaceId: string }> {
  return unwrap(api.api.v1.invitations.accept.$post({ json: { token: token.trim() } }));
}

/** A wrong, mistyped or expired code reads as one plain sentence, not a validator message. */
export function inviteCodeError(error: unknown): string {
  if (error instanceof ApiError && (error.code === 'VALIDATION_ERROR' || error.isNotFound)) {
    return "That code doesn't match an open invite. Check it, or ask for a new one.";
  }
  return describeError(error);
}

export async function revokeRequest(
  api: ApiClient,
  invitation: Pick<Invitation, 'id' | 'workspaceId'>,
): Promise<void> {
  await unwrap(
    api.api.v1.workspaces[':workspaceId'].invitations[':invitationId'].$delete({
      param: { workspaceId: invitation.workspaceId, invitationId: invitation.id },
    }),
  );
}

export async function markRead(api: ApiClient, notificationId: string): Promise<void> {
  await unwrap(
    api.api.v1.notifications[':notificationId'].read.$post({ param: { notificationId } }),
  );
}

export async function markAllRead(api: ApiClient): Promise<void> {
  await unwrap(api.api.v1.notifications['read-all'].$post());
}
