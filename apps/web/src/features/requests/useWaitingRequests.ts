import { useQuery } from '@tanstack/react-query';
import { useApi } from '~/app/providers/ApiProvider';
import { queries } from '~/lib/queries';
import { receivedRequests } from './api';
import { incomingConnectionsQuery } from './ConnectionRequests';

/** How many requests wait for an answer: people who want to connect, and venture invitations. */
export function useWaitingRequests(): number {
  const api = useApi();
  const notifications = useQuery(queries.notifications(api));
  const connections = useQuery(incomingConnectionsQuery(api));
  const invitations = receivedRequests((notifications.data ?? []).filter((n) => !n.readAt));
  return invitations.length + (connections.data?.items.length ?? 0);
}
