import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useApi } from '~/app/providers/ApiProvider';
import { Gate } from '~/components/illustrations/Buildings';
import { EmptyScene } from '~/components/shared/EmptyScene';
import { PageHeader } from '~/components/shared/PageHeader';
import { Button } from '~/components/ui/Button';
import { LoadingRows, Notice, QueryError } from '~/components/ui/Feedback';
import { Segmented } from '~/components/ui/Segmented';
import { ApiError, describeError } from '~/lib/api-error';
import { shortDate } from '~/lib/dates';
import { personHover } from '~/lib/person-hover';
import { queries } from '~/lib/queries';
import { qk } from '~/lib/query-keys';
import { useUi } from '~/stores/StoresProvider';
import type { ReceivedInvitation } from '~/types/api';
import {
  acceptInvitation,
  declineInvitation,
  fetchSentRequests,
  revokeRequest,
  type SentRequest,
} from './api';
import {
  IncomingConnections,
  incomingConnectionsQuery,
  OutgoingConnections,
  outgoingConnectionsQuery,
} from './ConnectionRequests';
import styles from './Requests.module.css';

type Tab = 'received' | 'sent';

export function Requests() {
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get('tab') === 'sent' ? 'sent' : 'received';

  return (
    <div className={styles.page}>
      <PageHeader title="Requests" subtitle="A conversation starts once a request is accepted." />
      <Segmented
        label="Requests"
        hideLabel
        value={tab}
        onChange={(t) => {
          setParams(t === 'sent' ? { tab: 'sent' } : {}, {
            replace: true,
            preventScrollReset: true,
          });
        }}
        options={[
          { value: 'received', label: 'Received' },
          { value: 'sent', label: 'Sent' },
        ]}
        className={styles.tabs}
      />
      {tab === 'received' ? <Received /> : <Sent />}
    </div>
  );
}

function Received() {
  const api = useApi();
  const invitations = useQuery(queries.receivedInvitations(api));
  const connections = useQuery(incomingConnectionsQuery(api));
  // Accepted requests stay on screen (with a link to the venture) until the user leaves.
  const [joined, setJoined] = useState<ReceivedInvitation[]>([]);
  if (invitations.isPending || connections.isPending)
    return <LoadingRows rows={2} label="Loading requests" />;
  if (invitations.isError)
    return <QueryError error={invitations.error} onRetry={() => void invitations.refetch()} />;
  if (connections.isError)
    return <QueryError error={connections.error} onRetry={() => void connections.refetch()} />;
  const waiting = invitations.data.filter((i) => !joined.some((j) => j.id === i.id));
  const people = connections.data.items;
  if (waiting.length === 0 && joined.length === 0 && people.length === 0) {
    return (
      <EmptyScene
        title="Nothing waiting at your gate"
        body="When someone asks to work with you, they arrive here."
        building={<Gate />}
        look={{ hair: 'bun', prop: 'sketchpad' }}
      />
    );
  }
  return (
    <>
      {people.length > 0 && <IncomingConnections items={people} />}
      {(waiting.length > 0 || joined.length > 0) && (
        <section aria-labelledby="teams-in" className={styles.group}>
          <h2 id="teams-in" className={styles.groupTitle}>
            Want you on their team
          </h2>
          <ul className={styles.list} aria-label="Received requests">
            {joined.map((i) => (
              <JoinedRow key={i.id} invitation={i} />
            ))}
            {waiting.map((i) => (
              <ReceivedRow
                key={i.id}
                invitation={i}
                onJoined={() => {
                  setJoined((all) => [i, ...all]);
                }}
              />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function JoinedRow({ invitation }: { invitation: ReceivedInvitation }) {
  return (
    <li className={styles.row}>
      <Notice tone="info">
        You are on the {invitation.workspaceName} team now.{' '}
        <Link to={`/app/ventures?v=${invitation.workspaceId}`}>Open the venture</Link>
      </Notice>
    </li>
  );
}

function ReceivedRow({
  invitation,
  onJoined,
}: {
  invitation: ReceivedInvitation;
  onJoined: () => void;
}) {
  const api = useApi();
  const qc = useQueryClient();
  const toast = useUi((s) => s.toast);
  const { id, workspaceName, invitedBy } = invitation;
  // Also after a failure: the invitation may have been withdrawn meanwhile.
  const refresh = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: qk.receivedInvitations }),
      qc.invalidateQueries({ queryKey: qk.notifications }),
    ]);
  const onError = async (error: unknown) => {
    toast(
      error instanceof ApiError && error.isNotFound
        ? 'This invite is no longer open. Ask them for a new one.'
        : describeError(error),
      'error',
    );
    await refresh();
  };

  const accept = useMutation({
    mutationFn: () => acceptInvitation(api, id),
    onSuccess: async () => {
      onJoined();
      toast(`You joined ${workspaceName}.`);
      await Promise.all([refresh(), qc.invalidateQueries({ queryKey: qk.ventures })]);
    },
    onError,
  });
  const decline = useMutation({
    mutationFn: () => declineInvitation(api, id),
    onSuccess: async () => {
      toast('Invite declined.', 'info');
      await refresh();
    },
    onError,
  });

  return (
    <li className={styles.row}>
      <div className={styles.rowHead}>
        <div>
          <p className={styles.rowTitle}>
            <span {...personHover(invitedBy?.userId)}>{invitedBy?.name ?? 'Someone'}</span> invited
            you to join {workspaceName}
          </p>
          <p className={styles.muted}>
            Sent {shortDate(invitation.createdAt)} · as {invitation.role} · expires{' '}
            {shortDate(invitation.expiresAt)}
          </p>
        </div>
        <div className={styles.rowActions}>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              decline.mutate();
            }}
            disabled={decline.isPending || accept.isPending}
          >
            Decline
          </Button>
          <Button
            size="sm"
            onClick={() => {
              accept.mutate();
            }}
            disabled={decline.isPending || accept.isPending}
            loading={accept.isPending}
            loadingLabel="Joining"
          >
            Accept
          </Button>
        </div>
      </div>
    </li>
  );
}

function Sent() {
  const api = useApi();
  const qc = useQueryClient();
  const toast = useUi((s) => s.toast);
  const ventures = useQuery(queries.ventures(api));
  const outgoing = useQuery(outgoingConnectionsQuery(api));
  const sent = useQuery({
    queryKey: qk.sentInvitations,
    queryFn: () => fetchSentRequests(api, ventures.data ?? []),
    enabled: ventures.isSuccess,
  });
  const revoke = useMutation({
    mutationFn: (inv: SentRequest) => revokeRequest(api, inv),
    onSuccess: async () => {
      toast('Invite withdrawn.', 'info');
      await qc.invalidateQueries({ queryKey: qk.sentInvitations });
    },
    onError: (error) => toast(describeError(error), 'error'),
  });

  if (ventures.isError)
    return <QueryError error={ventures.error} onRetry={() => void ventures.refetch()} />;
  if (sent.isError) return <QueryError error={sent.error} onRetry={() => void sent.refetch()} />;
  if (outgoing.isError)
    return <QueryError error={outgoing.error} onRetry={() => void outgoing.refetch()} />;
  if (!sent.data || !outgoing.data) return <LoadingRows rows={2} label="Loading sent requests" />;
  const pending = sent.data.filter((i) => i.status === 'pending');
  const people = outgoing.data.items;
  if (pending.length === 0 && people.length === 0) {
    return (
      <EmptyScene
        title="No requests out"
        body="Say hello to someone on People, or invite someone to a venture team from its page. Pending requests show up here."
        action={
          <Link className={styles.link} to="/app/ventures">
            Go to your ventures
          </Link>
        }
        building={<Gate />}
        look={{ hair: 'curly', prop: 'notebook' }}
      />
    );
  }
  return (
    <>
      {people.length > 0 && <OutgoingConnections items={people} />}
      {pending.length > 0 && (
        <ul className={styles.list} aria-label="Sent requests">
          {pending.map((inv) => (
            <li key={inv.id} className={styles.row}>
              <div className={styles.rowHead}>
                <div>
                  <p className={styles.rowTitle}>
                    {inv.email} · {inv.ventureName}
                  </p>
                  <p className={styles.muted}>
                    Sent {shortDate(inv.createdAt)} · as {inv.role} · expires{' '}
                    {shortDate(inv.expiresAt)}
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    revoke.mutate(inv);
                  }}
                  loading={revoke.isPending && revoke.variables.id === inv.id}
                  loadingLabel="Withdrawing"
                >
                  Withdraw
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
