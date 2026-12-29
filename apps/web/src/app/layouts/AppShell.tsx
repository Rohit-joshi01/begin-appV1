import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useCallback, useMemo, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { FloatingNav } from '~/components/navigation/FloatingNav';
import { TopBar } from '~/components/navigation/TopBar';
import {
  conversationsQuery,
  incomingRequestCount,
  messageAlerts,
  unreadConversationCount,
} from '~/features/messages/conversations';
import { RealtimeProvider, useRealtimeState } from '~/features/messages/realtime/RealtimeProvider';
import { PostAskDialog } from '~/features/open-calls/PostAskDialog';
import { PersonHoverCard } from '~/features/people/PersonHoverCard';
import { PersonPanel } from '~/features/people/PersonPanel';
import { SayHelloDialog } from '~/features/people/SayHelloDialog';
import { useWaitingRequests } from '~/features/requests/useWaitingRequests';
import { describeNotification } from '~/features/updates/notification-text';
import { useDesktopAlerts } from '~/hooks/useDesktopAlerts';
import { useTimeZoneCookie } from '~/hooks/useTimeZoneCookie';
import { useExtras } from '~/stores/StoresProvider';
import { queries } from '~/lib/queries';
import type { Notification } from '~/types/api';
import type { ConversationPages } from '~/features/messages/realtime/cache';
import { useApi } from '../providers/ApiProvider';
import styles from './AppShell.module.css';

/**
 * Authenticated chrome: top bar, page column, floating pill, and the global overlays.
 * Also owns the tab's single realtime connection (closed when the shell unmounts, e.g. on
 * logout).
 */
export function AppShell({
  user,
  realtimeUrl = null,
  children,
}: {
  user: { id: string; name: string };
  realtimeUrl?: string | null;
  children: ReactNode;
}) {
  return (
    <RealtimeProvider url={realtimeUrl} meId={user.id}>
      <Shell user={user}>{children}</Shell>
    </RealtimeProvider>
  );
}

function Shell({ user, children }: { user: { id: string; name: string }; children: ReactNode }) {
  useTimeZoneCookie();
  const api = useApi();
  const { desktopAlerts } = useExtras(user.id);
  // Alerts are for when this tab is in the background, where checking normally pauses.
  const notifications = useQuery({
    ...queries.notifications(api),
    refetchIntervalInBackground: desktopAlerts,
  });
  // Messages arrive over the live connection; without it, alerts check for them instead.
  const live = useRealtimeState((s) => s.status === 'connected');
  const check = {
    refetchInterval: desktopAlerts && !live ? 60_000 : (false as const),
    refetchIntervalInBackground: true,
  };
  const conversations = useInfiniteQuery({ ...conversationsQuery(api), ...check });
  const requests = useInfiniteQuery({ ...conversationsQuery(api, 'requests'), ...check });
  useAlerts(user.id, desktopAlerts, notifications.data, conversations.data, requests.data);
  const waiting = useWaitingRequests();
  const unread = (notifications.data ?? []).filter((n) => !n.readAt);
  const badges = {
    '/app/requests': waiting,
    '/app/messages':
      unreadConversationCount(conversations.data?.pages) +
      incomingRequestCount(requests.data?.pages, user.id),
    '/app/updates': unread.filter((n) => n.type !== 'workspace_invitation').length,
  };
  return (
    <div className={styles.shell}>
      <TopBar user={user} />
      <main id="main" className={styles.main} tabIndex={-1}>
        {children}
      </main>
      <FloatingNav badges={badges} />
      <PersonHoverCard />
      <PersonPanel />
      <SayHelloDialog />
      <PostAskDialog />
    </div>
  );
}

/** Desktop alerts for new notifications, messages and message requests. */
function useAlerts(
  meId: string,
  enabled: boolean,
  notifications: readonly Notification[] | undefined,
  conversations: ConversationPages | undefined,
  requests: ConversationPages | undefined,
) {
  const navigate = useNavigate();
  const open = useCallback((href: string) => void navigate(href), [navigate]);
  const updates = useMemo(
    () =>
      notifications
        ?.filter((n) => !n.readAt)
        .map((n) => ({ id: n.id, at: n.createdAt, ...describeNotification(n) })),
    [notifications],
  );
  const direct = useMemo(() => messageAlerts(conversations?.pages, meId), [conversations, meId]);
  const asked = useMemo(() => messageAlerts(requests?.pages, meId), [requests, meId]);
  useDesktopAlerts(updates, enabled, open);
  useDesktopAlerts(direct, enabled, open);
  useDesktopAlerts(asked, enabled, open);
}
