import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { FloatingNav } from '~/components/navigation/FloatingNav';
import { TopBar } from '~/components/navigation/TopBar';
import { PostAskDialog } from '~/features/open-calls/PostAskDialog';
import { PersonPanel } from '~/features/people/PersonPanel';
import { SayHelloDialog } from '~/features/people/SayHelloDialog';
import { receivedRequests } from '~/features/requests/api';
import { useDesktopAlerts } from '~/hooks/useDesktopAlerts';
import { useTimeZoneCookie } from '~/hooks/useTimeZoneCookie';
import { useExtras } from '~/stores/StoresProvider';
import { queries } from '~/lib/queries';
import { useApi } from '../providers/ApiProvider';
import styles from './AppShell.module.css';

/** Authenticated chrome: top bar, page column, floating pill, and the global overlays. */
export function AppShell({
  user,
  children,
}: {
  user: { id: string; name: string };
  children: ReactNode;
}) {
  useTimeZoneCookie();
  const api = useApi();
  const notifications = useQuery(queries.notifications(api));
  const { desktopAlerts } = useExtras(user.id);
  useDesktopAlerts(notifications.data, desktopAlerts);
  const unread = (notifications.data ?? []).filter((n) => !n.readAt);
  const badges = {
    '/app/requests': receivedRequests(unread).length,
    '/app/updates': unread.filter((n) => n.type !== 'workspace_invitation').length,
  };
  return (
    <div className={styles.shell}>
      <TopBar user={user} />
      <main id="main" className={styles.main} tabIndex={-1}>
        {children}
      </main>
      <FloatingNav badges={badges} />
      <PersonPanel />
      <SayHelloDialog />
      <PostAskDialog />
    </div>
  );
}
