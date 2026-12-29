import type { ApiClient } from '~/lib/api';
import { unwrap, unwrapPage } from '~/lib/api-error';
import type { Invitation, Notification, ReceivedInvitation } from '~/types/api';
import type { Venture } from '../ventures/api';

/**
 * Requests are built on venture invitations, the API's real "ask to work together" flow:
 * - Received: open invitations for the caller's own account.
 * - Sent: pending invitations on ventures the caller owns or admins.
 * Person-to-person intro requests are connections (ConnectionRequests.tsx).
 */
export async function fetchNotifications(api: ApiClient): Promise<Notification[]> {
  const { items } = await unwrapPage(api.api.v1.notifications.$get({ query: { pageSize: '100' } }));
  return items;
}

export async function fetchReceivedInvitations(api: ApiClient): Promise<ReceivedInvitation[]> {
  return unwrap(api.api.v1.invitations.$get());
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

/** Joins the venture's team. */
export async function acceptInvitation(
  api: ApiClient,
  invitationId: string,
): Promise<{ workspaceId: string }> {
  return unwrap(api.api.v1.invitations[':invitationId'].accept.$post({ param: { invitationId } }));
}

export async function declineInvitation(api: ApiClient, invitationId: string): Promise<void> {
  await unwrap(api.api.v1.invitations[':invitationId'].decline.$post({ param: { invitationId } }));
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
