import { MESSAGE_MAX_LENGTH } from '@begin/validators';
import { Send } from 'lucide-react';
import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { Button } from '~/components/ui/Button';
import styles from './DirectMessages.module.css';
import { isSendKey } from './enter-to-send';

/** While typing, `onTyping(true)` repeats this often; idle this long calls `onTyping(false)`. */
const TYPING_REFRESH_MS = 3000;
const TYPING_IDLE_MS = 2500;

/** Said above the composer when the first message to someone will be a message request. */
export function FirstMessageHint({ name }: { name: string }) {
  return (
    <p className={styles.requestHint}>
      You and {name} aren&rsquo;t connected yet, so your first message goes as a request. You can
      send more once {name} accepts.
    </p>
  );
}

/** The box you write a message in. Enter sends; Shift+Enter starts a new line. */
export function Composer({
  onSend,
  onTyping,
  disabled = false,
  sending = false,
  autoFocus = false,
}: {
  /** Returns whether the message was taken; if not, the text stays in the box. */
  onSend: (content: string) => boolean;
  onTyping?: (typing: boolean) => void;
  disabled?: boolean;
  /** A message is on its way and must arrive before the next one. */
  sending?: boolean;
  autoFocus?: boolean;
}) {
  const [body, setBody] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);
  const typingSince = useRef<number | null>(null);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tell = useRef(onTyping);
  useEffect(() => {
    tell.current = onTyping;
  });

  const stopTyping = () => {
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = null;
    if (typingSince.current !== null) {
      typingSince.current = null;
      tell.current?.(false);
    }
  };

  useEffect(
    () => () => {
      if (idleTimer.current) clearTimeout(idleTimer.current);
      if (typingSince.current !== null) tell.current?.(false);
    },
    [],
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
      tell.current?.(true);
    }
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(stopTyping, TYPING_IDLE_MS);
  }

  function submit() {
    const content = body.trim();
    if (!content || sending) return;
    stopTyping();
    if (onSend(content)) setBody('');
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
        autoFocus={autoFocus}
        disabled={disabled}
        readOnly={sending}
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
      <Button
        type="submit"
        icon={<Send size={16} />}
        disabled={disabled || !body.trim()}
        loading={sending}
        loadingLabel="Sending"
      >
        Send
      </Button>
    </form>
  );
}
