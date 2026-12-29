import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useApi } from '~/app/providers/ApiProvider';
import { Chair } from '~/components/illustrations/Buildings';
import { EmptyScene } from '~/components/shared/EmptyScene';
import md from '~/components/shared/MasterDetail.module.css';
import { PersonAvatar } from '~/components/shared/PersonAvatar';
import { Button, ButtonLink } from '~/components/ui/Button';
import { LoadingRows, Notice, QueryError } from '~/components/ui/Feedback';
import { useSessionUser } from '~/hooks/useSessionUser';
import { describeError } from '~/lib/api-error';
import { cx } from '~/lib/cx';
import { personHover } from '~/lib/person-hover';
import { qk } from '~/lib/query-keys';
import { ChatView } from './ChatView';
import {
  conversationTitle,
  counterpart,
  conversationsQuery,
  fetchConversation,
  findDirectConversation,
  listTime,
  previewText,
  type ConversationBox,
  type ConversationView,
} from './conversations';
import styles from './DirectMessages.module.css';
import page from './Messages.module.css';
import { NewChat } from './NewChat';
import { useRealtime, useRealtimeState } from './realtime/RealtimeProvider';

/**
 * A conversation list on the left, the open chat on the right: accepted direct and group
 * conversations (`box="direct"`), or message requests (`box="requests"`).
 */
export function DirectMessages({ box = 'direct' }: { box?: ConversationBox }) {
  const api = useApi();
  const me = useSessionUser();
  const rt = useRealtime();
  const [params, setParams] = useSearchParams();
  const selectedId = params.get('c');
  const withUser = params.get('with');

  const conversations = useInfiniteQuery(conversationsQuery(api, box));
  const list = (conversations.data?.pages ?? []).flatMap((p) => p.items);
  const inList = list.find((c) => c.id === selectedId);
  // A conversation linked directly may be beyond the first page: load it on its own.
  const single = useQuery({
    queryKey: qk.conversation(selectedId ?? ''),
    queryFn: () => fetchConversation(api, selectedId ?? ''),
    enabled: Boolean(selectedId) && conversations.isSuccess && !inList,
  });
  const selected = inList ?? single.data ?? null;

  /** Opens conversation `id` (or none) in `on`, this list unless said otherwise. */
  function select(id: string | null, on: ConversationBox = box) {
    setParams(
      { ...(on === 'requests' ? { tab: 'requests' } : {}), ...(id ? { c: id } : {}) },
      { replace: true, preventScrollReset: true },
    );
  }

  // A request accepted while open (here, or by the other person) belongs in Direct now.
  const acceptedHere =
    box === 'requests' && selected?.request.status === 'accepted' ? selected.id : null;
  useEffect(() => {
    if (acceptedHere) select(acceptedHere, 'direct');
  });

  /** Someone you aren't connected with: the chat is a message request until they accept. */
  function open(conversation: ConversationView) {
    select(conversation.id, conversation.request.status === 'accepted' ? 'direct' : 'requests');
  }

  // /app/messages?with=<userId> opens the chat with that person, or a new one that is created
  // with its first message. Looked up afresh each time, and not again while someone is writing.
  const opening = useQuery({
    queryKey: qk.directWith(withUser ?? ''),
    queryFn: () => findDirectConversation(api, withUser ?? ''),
    enabled: box === 'direct' && Boolean(withUser),
    gcTime: 0,
    staleTime: Infinity,
  });
  const existing = withUser ? opening.data?.conversation : null;
  useEffect(() => {
    if (existing) open(existing);
  });
  const newChat = withUser && opening.data && !existing ? opening.data : null;
  /** The chat started here, whose composer keeps the cursor. */
  const [startedId, setStartedId] = useState<string | null>(null);

  // Presence for everyone we have a direct conversation with.
  const counterpartIds = list
    .map((c) => counterpart(c, me.id)?.userId)
    .filter((id): id is string => Boolean(id))
    .join(',');
  useEffect(() => {
    if (counterpartIds) rt.watchPresence(counterpartIds.split(','));
  }, [rt, counterpartIds]);

  let body;
  if (conversations.isError) {
    body = <QueryError error={conversations.error} onRetry={() => void conversations.refetch()} />;
  } else if (conversations.isPending || opening.isLoading || existing) {
    body = <LoadingRows rows={4} label="Loading conversations" />;
  } else if (list.length === 0 && !selected && !newChat) {
    body = (
      <>
        {opening.isError && (
          <Notice tone="error" title="Couldn't open that conversation">
            {describeError(opening.error)}
          </Notice>
        )}
        {box === 'requests' ? (
          <EmptyScene
            title="No message requests"
            body="When someone you aren't connected with messages you, it waits here until you accept. Requests you send wait here too."
            building={<Chair />}
            look={{ hair: 'fringe', prop: 'notebook' }}
          />
        ) : (
          <EmptyScene
            title="No conversations yet"
            body="Find someone on People and send them a message. It shows up here."
            action={<ButtonLink to="/app/people">Find people</ButtonLink>}
            building={<Chair />}
            look={{ hair: 'fringe', prop: 'notebook' }}
          />
        )}
      </>
    );
  } else {
    body = (
      <div className={cx(md.grid, page.grid)}>
        <div className={styles.listColumn}>
          {opening.isError && (
            <Notice tone="error" title="Couldn't open that conversation">
              {describeError(opening.error)}
            </Notice>
          )}
          <ul className={md.list} aria-label="Conversations">
            {list.map((c) => (
              <ConversationItem
                key={c.id}
                conversation={c}
                meId={me.id}
                selected={!newChat && c.id === selected?.id}
                onSelect={() => {
                  select(c.id);
                }}
              />
            ))}
          </ul>
          {conversations.hasNextPage && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void conversations.fetchNextPage()}
              loading={conversations.isFetchingNextPage}
              loadingLabel="Loading more conversations"
            >
              Show more
            </Button>
          )}
        </div>
        {newChat ? (
          <NewChat
            key={newChat.person.userId}
            person={newChat.person}
            trusted={newChat.trusted}
            onBack={() => {
              select(null);
            }}
            onStarted={(conversation) => {
              setStartedId(conversation.id);
              open(conversation);
            }}
          />
        ) : selected ? (
          <ChatView
            key={selected.id}
            conversation={selected}
            meId={me.id}
            startTyping={selected.id === startedId}
            onBack={() => {
              select(null);
            }}
            onAnswered={(answered) => {
              select(
                answered.request.status === 'accepted' ? answered.id : null,
                answered.request.status === 'accepted' ? 'direct' : 'requests',
              );
            }}
          />
        ) : single.isError ? (
          <div className={md.detail}>
            <QueryError error={single.error} onRetry={() => void single.refetch()} />
          </div>
        ) : (
          <div className={cx(md.detail, styles.placeholder)}>
            <p>Choose a conversation to start talking.</p>
          </div>
        )}
      </div>
    );
  }

  return <div className={selected || newChat ? md.hasSelection : md.noSelection}>{body}</div>;
}

function ConversationItem({
  conversation,
  meId,
  selected,
  onSelect,
}: {
  conversation: ConversationView;
  meId: string;
  selected: boolean;
  onSelect: () => void;
}) {
  const other = counterpart(conversation, meId);
  const online = useRealtimeState((s) => (other ? Boolean(s.online[other.userId]) : false));
  const typing = useRealtimeState((s) =>
    Object.keys(s.typing[conversation.id] ?? {}).some((id) => id !== meId),
  );
  const title = conversationTitle(conversation, meId);
  const when = conversation.lastMessageAt ?? conversation.createdAt;
  const unread = conversation.unreadCount;
  return (
    <li>
      <button
        type="button"
        className={cx(md.item, selected && md.itemSelected)}
        aria-current={selected ? 'true' : undefined}
        aria-label={`${title}${online ? ', online' : ''}${unread > 0 ? `, ${unread} unread` : ''}`}
        onClick={onSelect}
      >
        <span className={styles.avatarWrap}>
          <PersonAvatar
            id={other?.userId ?? conversation.id}
            name={title}
            size={40}
            hover={Boolean(other)}
          />
          {other && (
            <span className={cx(styles.dot, online && styles.dotOnline)} aria-hidden="true" />
          )}
        </span>
        <span className={cx(md.itemText, styles.itemText)}>
          <span className={styles.itemTop}>
            <span className={cx(md.itemTitle, styles.itemTitle)} {...personHover(other?.userId)}>
              {title}
            </span>
            <time className={styles.itemTime} dateTime={when}>
              {listTime(when)}
            </time>
          </span>
          <span className={styles.itemBottom}>
            <span className={cx(md.itemMeta, styles.preview, unread > 0 && styles.previewUnread)}>
              {typing ? 'typing…' : previewText(conversation, meId)}
            </span>
            {unread > 0 && (
              <span className={styles.unread} aria-hidden="true">
                {unread > 99 ? '99+' : unread}
              </span>
            )}
          </span>
        </span>
      </button>
    </li>
  );
}
