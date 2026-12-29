import { useQuery } from '@tanstack/react-query';
import { useApi } from '~/app/providers/ApiProvider';
import { queries } from '~/lib/queries';
import { incomingConnectionsQuery } from './ConnectionRequests';

/** How many requests wait for an answer: people who want to connect, and venture invitations. */
export function useWaitingRequests(): number {
  const api = useApi();
  const invitations = useQuery(queries.receivedInvitations(api));
  const connections = useQuery(incomingConnectionsQuery(api));
  return (invitations.data?.length ?? 0) + (connections.data?.items.length ?? 0);
}
