import { useInfiniteQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { useApi } from '~/app/providers/ApiProvider';
import md from '~/components/shared/MasterDetail.module.css';
import { PageHeader } from '~/components/shared/PageHeader';
import { Segmented } from '~/components/ui/Segmented';
import { useSessionUser } from '~/hooks/useSessionUser';
import { cx } from '~/lib/cx';
import { conversationsQuery, incomingRequestCount } from './conversations';
import { DirectMessages } from './DirectMessages';
import styles from './Messages.module.css';
import { OpenCallThreads } from './OpenCallThreads';

type Tab = 'direct' | 'requests' | 'threads';

const SUBTITLES: Record<Tab, string> = {
  direct: 'Talk one-to-one or in groups, live.',
  requests:
    "Messages from people you aren't connected with yet. Accept one to move it to Direct messages.",
  threads: 'Talk with your teams about each open call.',
};

/**
 * Messages: live direct and group conversations, message requests from people you aren't
 * connected with, and the comment threads on open calls.
 */
export function Messages() {
  const api = useApi();
  const me = useSessionUser();
  const [params, setParams] = useSearchParams();
  // `?thread=` links (from notifications) predate the tabs and still open the threads tab.
  const tab: Tab =
    params.get('tab') === 'threads' || params.has('thread')
      ? 'threads'
      : params.get('tab') === 'requests'
        ? 'requests'
        : 'direct';
  const requests = useInfiniteQuery(conversationsQuery(api, 'requests'));
  const waiting = incomingRequestCount(requests.data?.pages, me.id);
  const tabs = [
    { value: 'direct', label: 'Direct messages' },
    { value: 'requests', label: waiting > 0 ? `Requests (${String(waiting)})` : 'Requests' },
    { value: 'threads', label: 'Open call threads' },
  ] as const;

  return (
    <div className={cx(md.page, styles.page)}>
      <div className={styles.heading}>
        <PageHeader
          title="Messages"
          subtitle={SUBTITLES[tab]}
          action={
            <Segmented
              label="Show"
              hideLabel
              options={tabs}
              value={tab}
              onChange={(next) => {
                setParams(next === 'direct' ? {} : { tab: next }, {
                  replace: true,
                  preventScrollReset: true,
                });
              }}
            />
          }
        />
      </div>
      {tab === 'threads' ? <OpenCallThreads /> : <DirectMessages key={tab} box={tab} />}
    </div>
  );
}
