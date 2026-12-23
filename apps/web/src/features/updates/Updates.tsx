import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import { Character } from '~/components/illustrations/Character';
import { PersonCharacter } from '~/components/shared/PersonAvatar';
import { Link } from 'react-router';
import { useApi } from '~/app/providers/ApiProvider';
import { PageHeader } from '~/components/shared/PageHeader';
import { Button } from '~/components/ui/Button';
import { EmptyState, LoadingRows, QueryError } from '~/components/ui/Feedback';
import { describeError } from '~/lib/api-error';
import { cx } from '~/lib/cx';
import { shortDate } from '~/lib/dates';
import { queries } from '~/lib/queries';
import { qk } from '~/lib/query-keys';
import { useUi } from '~/stores/StoresProvider';
import type { Notification } from '~/types/api';
import { markAllRead, markRead } from '../requests/api';
import { buildUpdates } from './model';
import { describeNotification } from './notification-text';
import styles from './Updates.module.css';

export function Updates() {
  const api = useApi();
  const qc = useQueryClient();
  const toast = useUi((s) => s.toast);
  const notifications = useQuery(queries.notifications(api));
  const ventures = useQuery(queries.ventures(api));

  const readOne = useMutation({
    mutationFn: (n: Notification) => markRead(api, n.id),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.notifications }),
    onError: (error) => toast(describeError(error), 'error'),
  });
  const readAll = useMutation({
    mutationFn: () => markAllRead(api),
    onSuccess: async () => {
      toast('All caught up.', 'info');
      await qc.invalidateQueries({ queryKey: qk.notifications });
    },
    onError: (error) => toast(describeError(error), 'error'),
  });

  const list = notifications.data ?? [];
  const unread = list.filter((n) => !n.readAt).length;
  const feed = buildUpdates(ventures.data ?? []);

  return (
    <div className={styles.page}>
      <PageHeader
        title="Updates"
        subtitle="What changed on ventures around you."
        action={
          unread > 0 ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                readAll.mutate();
              }}
              loading={readAll.isPending}
              loadingLabel="Marking"
            >
              Mark all read
            </Button>
          ) : undefined
        }
      />
      {notifications.isError && (
        <QueryError error={notifications.error} onRetry={() => void notifications.refetch()} />
      )}
      {list.length > 0 && (
        <section className={styles.card} aria-labelledby="for-you">
          <h2 id="for-you" className={styles.heading}>
            For you {unread > 0 && <span className={styles.count}>{unread} new</span>}
          </h2>
          <ul className={styles.list}>
            {list.slice(0, 20).map((n) => {
              const { text, href } = describeNotification(n);
              return (
                <li key={n.id} className={cx(styles.row, !n.readAt && styles.rowUnread)}>
                  <span className={styles.bell}>
                    <Bell size={18} aria-hidden="true" />
                  </span>
                  <div className={styles.rowText}>
                    {href ? (
                      <Link
                        to={href}
                        onClick={() => {
                          if (!n.readAt) readOne.mutate(n);
                        }}
                      >
                        {text}
                      </Link>
                    ) : (
                      <span>{text}</span>
                    )}
                    <span className={styles.muted}>{shortDate(n.createdAt)}</span>
                  </div>
                  {!n.readAt && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        readOne.mutate(n);
                      }}
                      aria-label={`Mark "${text}" read`}
                    >
                      Mark read
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {ventures.isPending || notifications.isPending ? (
        <LoadingRows rows={4} height={72} label="Loading updates" />
      ) : ventures.isError ? (
        <QueryError error={ventures.error} onRetry={() => void ventures.refetch()} />
      ) : feed.length === 0 ? (
        list.length === 0 && (
          <EmptyState
            title="Quiet for now"
            body="New pages and asks from your ventures, invites and messages show up here."
            illustration={<Character hair="headband" prop="megaphone" width={110} height={146} />}
          />
        )
      ) : (
        <section className={styles.card} aria-label="On your ventures">
          <ul className={styles.list}>
            {feed.map((u) => {
              const venture = ventures.data.find((v) => v.id === u.ventureId);
              return (
                <li key={u.id} className={styles.row}>
                  <PersonCharacter
                    id={venture?.createdById ?? u.ventureId}
                    className={styles.character}
                  />
                  <div className={styles.rowText}>
                    <Link
                      to={
                        u.askId
                          ? `/app/open-calls?ask=${u.askId}`
                          : `/app/ventures?v=${u.ventureId}`
                      }
                    >
                      {u.title}
                    </Link>
                    <span className={styles.muted}>
                      {[u.meta, shortDate(u.at)].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
