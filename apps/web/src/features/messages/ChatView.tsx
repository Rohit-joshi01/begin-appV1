import { MESSAGE_MAX_LENGTH } from '@begin/validators';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Send } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type SubmitEvent } from 'react';
import { Link } from 'react-router';
import { useApi } from '~/app/providers/ApiProvider';
import md from '~/components/shared/MasterDetail.module.css';
import { PersonAvatar } from '~/components/shared/PersonAvatar';
import { Button } from '~/components/ui/Button';
import { LoadingRows, Notice, QueryError } from '~/components/ui/Feedback';
import { describeError } from '~/lib/api-error';
import { firstName } from '~/lib/character';
import { cx } from '~/lib/cx';
import { qk } from '~/lib/query-keys';
import {
  answerRequest,
  bubbleTime,
  conversationTitle,
  counterpart,
  fetchMessages,
  receiptFor,
  type ConversationView,
  type MessageView,
} from './conversations';
import styles from './DirectMessages.module.css';
import { isSendKey } from './enter-to-send';
import { useRealtime, useRealtimeState } from './realtime/RealtimeProvider';
import type { ConnectionStatus } from './realtime/client';
import type { PendingMessage } from './realtime/store';
import { useBringIntoView, useStickToBottom } from './useStickToBottom';

/** While typing, `typing:start` is re-sent this often; idle this long sends `typing:stop`. */
const TYPING_REFRESH_MS = 3000;
const TYPING_IDLE_MS = 2500;

export function ChatView({
  conversation,
  meId,
  onBack,
  onAnswered,
}: {
  conversation: ConversationView;
  meId: string;
  onBack: () => void;
  /** After the viewer accepts or declines this message request. */
  onAnswered?: (conversation: ConversationView) => void;
}) {
  const api = useApi();
  const rt = useRealtime();
  const id = conversation.id;
  const status = useRealtimeState((s) => s.status);
  const pending = useRealtimeState((s) => s.pending[id]);
  const typingRoom = useRealtimeState((s) => s.typing[id]);
  const other = counterpart(conversation, meId);
  const otherOnline = useRealtimeState((s) => (other ? Boolean(s.online[other.userId]) : false));
  // The whole chat scrolls, so the wheel works anywhere on it; the name and the composer stay put.
  const scrollRef = useRef<HTMLElement>(null);
  const footRef = useRef<HTMLDivElement>(null);
  const keepOffset = useRef<number | null>(null);
  const stickRef = useStickToBottom(scrollRef, footRef);
  useBringIntoView(scrollRef);

  const messages = useInfiniteQuery({
    queryKey: qk.messages(id),
    queryFn: ({ pageParam }) => fetchMessages(api, id, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

  // Live channel for typing indicators while this conversation is open.
  useEffect(() => {
    rt.join(id);
    return () => {
      rt.leave(id);
    };
  }, [rt, id]);

  // While visible, this conversation's new messages count as read.
  useEffect(() => {
    const update = () => {
      rt.setActiveConversation(document.visibilityState === 'visible' ? id : null);
    };
    update();
    document.addEventListener('visibilitychange', update);
    return () => {
      document.removeEventListener('visibilitychange', update);
      rt.setActiveConversation(null);
    };
  }, [rt, id]);

  const stored = (messages.data?.pages ?? []).flatMap((p) => p.items).reverse();
  const storedIds = new Set(stored.map((m) => m.clientMessageId));
  const waiting = (pending ?? []).filter((p) => !storedIds.has(p.clientMessageId));
  const newestFromOthers = [...stored].reverse().find((m) => m.senderId !== meId);

  // Mark read when something new from others is on screen and the tab is visible.
  const unreadMarker =
    newestFromOthers &&
    (!conversation.lastReadAt || newestFromOthers.createdAt > conversation.lastReadAt)
      ? newestFromOthers.id
      : null;
  useEffect(() => {
    if (!unreadMarker) return;
    const mark = () => {
      if (document.visibilityState === 'visible') rt.markRead(id);
    };
    mark();
    document.addEventListener('visibilitychange', mark);
    return () => {
      document.removeEventListener('visibilitychange', mark);
    };
  }, [rt, id, unreadMarker]);

  // Scroll: stay at the bottom for new messages; keep position when older ones load above.
  const lastKey = `${stored.at(-1)?.id ?? ''}:${waiting.length}`;
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (keepOffset.current !== null) {
      el.scrollTop = el.scrollHeight - keepOffset.current;
      keepOffset.current = null;
      return;
    }
    if (stickRef.current) el.scrollTop = el.scrollHeight;
  }, [lastKey, messages.data?.pages.length, stickRef]);

  function loadEarlier() {
    const el = scrollRef.current;
    if (el) keepOffset.current = el.scrollHeight - el.scrollTop;
    void messages.fetchNextPage();
  }

  const typers = Object.entries(typingRoom ?? {})
    .filter(([userId]) => userId !== meId)
    .map(([userId]) => conversation.members.find((m) => m.userId === userId)?.name.split(' ')[0])
    .filter(Boolean);
  const title = conversationTitle(conversation, meId);
  const subtitle =
    typers.length > 0
      ? `${typers.join(', ')} ${typers.length > 1 ? 'are' : 'is'} typing…`
      : other
        ? otherOnline
          ? 'Online'
          : 'Offline'
        : `${conversation.members.length} people`;
  const lastMine = [...stored].reverse().find((m) => m.senderId === meId && !m.deletedAt);

  return (
    <section ref={scrollRef} className={cx(md.detail, styles.chat)} aria-labelledby="chat-title">
      <div className={styles.chatTop}>
        <Button
          variant="ghost"
          size="sm"
          className={md.back}
          icon={<ArrowLeft size={16} />}
          onClick={onBack}
        >
          All conversations
        </Button>
        <header className={styles.chatHead}>
          <span className={styles.avatarWrap}>
            <PersonAvatar id={other?.userId ?? id} name={title} size={44} />
            {other && (
              <span
                className={cx(styles.dot, otherOnline && styles.dotOnline)}
                aria-hidden="true"
              />
            )}
          </span>
          <div>
            <h2 id="chat-title" className={styles.chatTitle}>
              {title}
            </h2>
            <p className={styles.chatSub} aria-live="polite">
              {subtitle}
            </p>
          </div>
        </header>

        <ConnectionBanner status={status} onRetry={rt.reconnect} />
      </div>

      <div className={styles.thread}>
        {messages.isPending ? (
          <LoadingRows rows={3} height={44} label="Loading messages" />
        ) : messages.isError ? (
          <QueryError error={messages.error} onRetry={() => void messages.refetch()} />
        ) : (
          <>
            {messages.hasNextPage && (
              <div className={styles.earlier}>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={loadEarlier}
                  loading={messages.isFetchingNextPage}
                  loadingLabel="Loading earlier messages"
                >
                  Load earlier messages
                </Button>
              </div>
            )}
            {stored.length === 0 && waiting.length === 0 ? (
              <p className={styles.empty}>No messages yet. Say hello.</p>
            ) : (
              <ol className={styles.bubbles} aria-label={`Messages with ${title}`}>
                {stored.map((m) => (
                  <Bubble
                    key={m.id}
                    message={m}
                    mine={m.senderId === meId}
                    author={conversation.members.find((x) => x.userId === m.senderId)?.name}
                    showAuthor={conversation.type === 'group'}
                    receipt={m.id === lastMine?.id ? receiptFor(m, conversation, meId) : null}
                  />
                ))}
                {waiting.map((p) => (
                  <PendingBubble key={p.clientMessageId} message={p} />
                ))}
              </ol>
            )}
          </>
        )}
      </div>

      <div ref={footRef} className={styles.chatFoot}>
        {(() => {
          const step = requestStep(conversation, meId, stored, waiting.length > 0);
          const name = firstName(other?.name ?? 'They');
          if (step === 'loading') return null;
          if (step === 'answer') {
            return (
              <RequestAnswer conversation={conversation} name={name} onAnswered={onAnswered} />
            );
          }
          if (step === 'waiting') {
            return (
              <p className={styles.requestNote} role="status">
                Message request sent. You can send more once {name} accepts.
              </p>
            );
          }
          return (
            <>
              {step === 'first' && (
                <p className={styles.requestHint}>
                  You and {name} aren&rsquo;t connected yet, so your first message goes as a
                  request. You can send more once {name} accepts.
                </p>
              )}
              <Composer conversationId={id} disabled={status === 'unauthorized'} />
            </>
          );
        })()}
      </div>
    </section>
  );
}

/**
 * What the bottom of a chat offers. In a message request the first message is the request:
 * its sender then waits, and the person it was sent to answers it before replying. Read from
 * the messages themselves, so it changes the moment the first message is sent.
 */
function requestStep(
  conversation: ConversationView,
  meId: string,
  stored: readonly MessageView[],
  sending: boolean,
): 'compose' | 'first' | 'waiting' | 'answer' | 'loading' {
  if (conversation.type !== 'direct' || conversation.request.status === 'accepted') {
    return 'compose';
  }
  if (sending || stored.some((m) => m.senderId === meId)) return 'waiting';
  if (stored.some((m) => m.senderId && m.senderId !== meId)) return 'answer';
  // No messages loaded yet could still mean "not loaded": only an empty, known chat is new.
  return conversation.lastMessageAt ? 'loading' : 'first';
}

function RequestAnswer({
  conversation,
  name,
  onAnswered,
}: {
  conversation: ConversationView;
  name: string;
  onAnswered?: (conversation: ConversationView) => void;
}) {
  const api = useApi();
  const qc = useQueryClient();
  const answer = useMutation({
    mutationFn: (verb: 'accept' | 'decline') => answerRequest(api, conversation.id, verb),
    onSuccess: (answered) => {
      // Move the chat at once (the answered conversation is in the cache), then refresh the
      // Direct and Requests lists behind it instead of making the person wait for both.
      qc.setQueryData(qk.conversation(answered.id), answered);
      onAnswered?.(answered);
      void qc.invalidateQueries({ queryKey: qk.conversations });
    },
  });
  return (
    <div className={styles.requestBar} role="group" aria-label="Message request">
      {answer.isError && (
        <Notice tone="error" title="Couldn't answer the request">
          {describeError(answer.error)}
        </Notice>
      )}
      <p className={styles.requestText}>
        {name} wants to message you. Accept to reply; the chat moves to Direct messages. If you
        decline, {name} isn&rsquo;t told.
      </p>
      <div className={styles.requestActions}>
        <Button
          variant="secondary"
          onClick={() => {
            answer.mutate('decline');
          }}
          disabled={answer.isPending}
        >
          Decline
        </Button>
        <Button
          onClick={() => {
            answer.mutate('accept');
          }}
          loading={answer.isPending && answer.variables === 'accept'}
          loadingLabel="Accepting"
          disabled={answer.isPending}
        >
          Accept
        </Button>
      </div>
    </div>
  );
}

function ConnectionBanner({ status, onRetry }: { status: ConnectionStatus; onRetry: () => void }) {
  if (status === 'connected' || status === 'idle' || status === 'closed') return null;
  const text =
    status === 'connecting'
      ? 'Connecting…'
      : status === 'reconnecting'
        ? 'Reconnecting… Messages you send will go out when the connection is back.'
        : status === 'offline'
          ? "You're offline. Messages you send will go out when you reconnect."
          : 'Your session ended.';
  return (
    <p className={styles.banner} role="status" data-status={status}>
      {text}{' '}
      {status === 'unauthorized' ? (
        <Link to="/login">Log in again</Link>
      ) : status !== 'connecting' ? (
        <button type="button" className={styles.linkButton} onClick={onRetry}>
          Retry now
        </button>
      ) : null}
    </p>
  );
}

function Bubble({
  message,
  mine,
  author,
  showAuthor,
  receipt,
}: {
  message: MessageView;
  mine: boolean;
  author: string | undefined;
  showAuthor: boolean;
  receipt: 'read' | 'delivered' | 'sent' | null;
}) {
  const rt = useRealtime();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.content ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const deleted = message.deletedAt !== null;

  function saveEdit() {
    const content = draft.trim();
    if (content && content !== message.content) rt.editMessage(message.id, content);
    setEditing(false);
  }

  return (
    <li className={cx(styles.row, mine && styles.mine)} data-message-id={message.id}>
      {!mine && <PersonAvatar id={message.senderId ?? message.id} name={author} size={30} />}
      <div className={styles.stack}>
        <div className={cx(styles.bubble, deleted && styles.deleted)}>
          {showAuthor && !mine && <span className={styles.author}>{author ?? 'Someone'}</span>}
          {editing ? (
            <form
              className={styles.editForm}
              onSubmit={(e) => {
                e.preventDefault();
                saveEdit();
              }}
            >
              <label className="visually-hidden" htmlFor={`edit-${message.id}`}>
                Edit message
              </label>
              <textarea
                id={`edit-${message.id}`}
                className={styles.editInput}
                value={draft}
                maxLength={MESSAGE_MAX_LENGTH}
                rows={2}
                autoFocus
                onChange={(e) => {
                  setDraft(e.target.value);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setEditing(false);
                }}
              />
              <div className={styles.editActions}>
                <button type="submit" className={styles.linkButton}>
                  Save
                </button>
                <button
                  type="button"
                  className={styles.linkButton}
                  onClick={() => {
                    setEditing(false);
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <p>{deleted ? 'Message deleted' : message.content}</p>
          )}
        </div>
        <span className={styles.meta}>
          <time dateTime={message.createdAt}>{bubbleTime(message.createdAt)}</time>
          {message.editedAt && !deleted && ' · edited'}
          {receipt &&
            ` · ${receipt === 'read' ? 'Read' : receipt === 'delivered' ? 'Delivered' : 'Sent'}`}
          {mine && !deleted && !editing && (
            <>
              {' · '}
              <button
                type="button"
                className={styles.linkButton}
                onClick={() => {
                  setDraft(message.content ?? '');
                  setEditing(true);
                }}
              >
                Edit
              </button>
              {' · '}
              {confirmDelete ? (
                <>
                  <button
                    type="button"
                    className={cx(styles.linkButton, styles.danger)}
                    onClick={() => {
                      rt.deleteMessage(message.id);
                      setConfirmDelete(false);
                    }}
                  >
                    Confirm delete
                  </button>{' '}
                  <button
                    type="button"
                    className={styles.linkButton}
                    onClick={() => {
                      setConfirmDelete(false);
                    }}
                  >
                    Keep
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className={styles.linkButton}
                  onClick={() => {
                    setConfirmDelete(true);
                  }}
                >
                  Delete
                </button>
              )}
            </>
          )}
        </span>
      </div>
    </li>
  );
}

function PendingBubble({ message }: { message: PendingMessage }) {
  const rt = useRealtime();
  const store = rt.store;
  return (
    <li className={cx(styles.row, styles.mine)} data-pending={message.status}>
      <div className={styles.stack}>
        <div className={cx(styles.bubble, styles.pending)}>
          <p>{message.content}</p>
        </div>
        <span
          className={cx(styles.meta, message.status === 'failed' && styles.danger)}
          role={message.status === 'failed' ? 'alert' : undefined}
        >
          {message.status === 'sending' ? (
            'Sending…'
          ) : (
            <>
              {message.error ?? 'Not sent.'}{' '}
              <button
                type="button"
                className={styles.linkButton}
                onClick={() => {
                  rt.retry(message.clientMessageId);
                }}
              >
                Retry
              </button>
              {' · '}
              <button
                type="button"
                className={styles.linkButton}
                onClick={() => {
                  store.getState().discardPending(message.clientMessageId);
                }}
              >
                Discard
              </button>
            </>
          )}
        </span>
      </div>
    </li>
  );
}

function Composer({ conversationId, disabled }: { conversationId: string; disabled: boolean }) {
  const rt = useRealtime();
  const [body, setBody] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);
  const typingSince = useRef<number | null>(null);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopTyping = () => {
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = null;
    if (typingSince.current !== null) {
      typingSince.current = null;
      rt.setTyping(conversationId, false);
    }
  };

  useEffect(
    () => () => {
      if (idleTimer.current) clearTimeout(idleTimer.current);
      if (typingSince.current !== null) rt.setTyping(conversationId, false);
    },
    [rt, conversationId],
  );

  function onChange(value: string) {
    setBody(value);
    if (!value.trim()) {
      stopTyping();
      return;
    }
    const now = Date.now();
    if (typingSince.current === null || now - typingSince.current > TYPING_REFRESH_MS) {
      typingSince.current = now;
      rt.setTyping(conversationId, true);
    }
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(stopTyping, TYPING_IDLE_MS);
  }

  function submit() {
    const content = body.trim();
    if (!content) return;
    stopTyping();
    rt.sendMessage(conversationId, content);
    setBody('');
    // A click on Send takes the cursor away: put it back for the next message.
    box.current?.focus();
  }

  return (
    <form
      className={styles.compose}
      onSubmit={(e: SubmitEvent<HTMLFormElement>) => {
        e.preventDefault();
        submit();
      }}
    >
      <label htmlFor="dm-compose" className="visually-hidden">
        Write a message
      </label>
      <textarea
        ref={box}
        id="dm-compose"
        className={styles.input}
        rows={1}
        value={body}
        maxLength={MESSAGE_MAX_LENGTH}
        placeholder="Write a message"
        disabled={disabled}
        onChange={(e) => {
          onChange(e.target.value);
        }}
        onKeyDown={(e) => {
          if (isSendKey(e)) {
            e.preventDefault();
            submit();
          }
        }}
      />
      <Button type="submit" icon={<Send size={16} />} disabled={disabled || !body.trim()}>
        Send
      </Button>
    </form>
  );
}
