import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useRef } from 'react';
import { useApi } from '~/app/providers/ApiProvider';
import md from '~/components/shared/MasterDetail.module.css';
import { PersonAvatar } from '~/components/shared/PersonAvatar';
import { Button } from '~/components/ui/Button';
import { Notice } from '~/components/ui/Feedback';
import { describeError } from '~/lib/api-error';
import { firstName } from '~/lib/character';
import { cx } from '~/lib/cx';
import { personHover } from '~/lib/person-hover';
import { qk } from '~/lib/query-keys';
import { Composer, FirstMessageHint } from './Composer';
import {
  openDirectConversation,
  type ConversationView,
  type DirectLookupView,
} from './conversations';
import styles from './DirectMessages.module.css';
import type { MessagePages } from './realtime/cache';
import { useRealtime, useRealtimeState } from './realtime/RealtimeProvider';
import { useBringIntoView } from './useStickToBottom';

/**
 * A chat with someone you haven't written to yet. It exists only on this screen: the
 * conversation is created when the first message is sent, so looking at it leaves no trace.
 */
export function NewChat({
  person,
  trusted,
  onBack,
  onStarted,
}: {
  person: DirectLookupView['person'];
  trusted: boolean;
  onBack: () => void;
  /** The conversation now exists and its first message is on its way. */
  onStarted: (conversation: ConversationView) => void;
}) {
  const api = useApi();
  const qc = useQueryClient();
  const rt = useRealtime();
  const status = useRealtimeState((s) => s.status);
  const scrollRef = useRef<HTMLElement>(null);
  useBringIntoView(scrollRef);
  const name = firstName(person.name);

  const start = useMutation({
    mutationFn: async (content: string) => ({
      conversation: await openDirectConversation(api, person.userId),
      content,
    }),
    onSuccess: ({ conversation, content }) => {
      // Known already, so the chat opens at once instead of loading what was just created.
      qc.setQueryData(qk.conversation(conversation.id), conversation);
      if (!conversation.lastMessageAt) {
        qc.setQueryData<MessagePages>(qk.messages(conversation.id), {
          pages: [{ items: [], nextCursor: null }],
          pageParams: [undefined],
        });
      }
      rt.sendMessage(conversation.id, content);
      onStarted(conversation);
      void qc.invalidateQueries({ queryKey: qk.conversations });
    },
  });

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
            <PersonAvatar id={person.userId} name={person.name} size={44} hover />
          </span>
          <div>
            <h2 id="chat-title" className={styles.chatTitle}>
              <span {...personHover(person.userId)}>{person.name}</span>
            </h2>
            <p className={styles.chatSub}>New chat</p>
          </div>
        </header>
      </div>

      <div className={styles.thread}>
        <p className={styles.empty}>No messages yet. Say hello.</p>
      </div>

      <div className={styles.chatFoot}>
        {start.isError && (
          <Notice tone="error" title="Couldn't send your message">
            {describeError(start.error)}
          </Notice>
        )}
        {!trusted && <FirstMessageHint name={name} />}
        <Composer
          disabled={status === 'unauthorized'}
          sending={start.isPending}
          onSend={(content) => {
            start.mutate(content);
            // Kept in the box until the chat opens, so nothing is lost if this fails.
            return false;
          }}
        />
      </div>
    </section>
  );
}
