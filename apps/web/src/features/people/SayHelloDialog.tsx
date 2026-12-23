import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useApi } from '~/app/providers/ApiProvider';
import { Button } from '~/components/ui/Button';
import { Dialog } from '~/components/ui/Dialog';
import { Notice } from '~/components/ui/Feedback';
import { PersonAvatar } from '~/components/shared/PersonAvatar';
import { MissingApiError } from '~/lib/api-error';
import { firstName } from '~/lib/character';
import { queries } from '~/lib/queries';
import { useUi } from '~/stores/StoresProvider';
import type { SayHelloTarget } from '~/stores/ui';
import { sendIntroNote } from './intro';
import styles from './SayHelloDialog.module.css';

/**
 * "Say hello to Rohit": a prefilled note. The API has no endpoint for person-to-person
 * notes yet, so sending explains that nothing was delivered and offers the person's own
 * public links instead of pretending the note went out.
 */
export function SayHelloDialog() {
  const target = useUi((s) => s.sayHello);
  return target ? <SayHello key={target.userId} target={target} /> : null;
}

function SayHello({ target }: { target: SayHelloTarget }) {
  const api = useApi();
  const close = useUi((s) => s.closeSayHello);
  const toast = useUi((s) => s.toast);
  const [note, setNote] = useState(target.note);
  const [blocked, setBlocked] = useState<string | null>(null);
  const person = useQuery({
    ...queries.person(api, target.userId),
    enabled: Boolean(blocked),
  });

  const first = firstName(target.name);
  const links = person.data?.socialLinks.filter((l) => l.platform !== 'other') ?? [];

  async function send() {
    try {
      await sendIntroNote(target.userId, note);
    } catch (error) {
      if (error instanceof MissingApiError) setBlocked(error.message);
      else throw error;
    }
  }

  return (
    <Dialog
      open
      onClose={close}
      title={`Say hello to ${first}`}
      icon={<PersonAvatar id={target.userId} size={30} />}
      footer={
        blocked ? (
          <>
            <Button
              variant="secondary"
              onClick={() => {
                void navigator.clipboard.writeText(note).then(
                  () => toast('Note copied'),
                  () => toast('Could not copy the note', 'error'),
                );
              }}
            >
              Copy note
            </Button>
            <Button onClick={close}>Done</Button>
          </>
        ) : (
          <>
            <span className={styles.footnote}>{first} sees your page.</span>
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button onClick={() => void send()} disabled={!note.trim()}>
              Send note
            </Button>
          </>
        )
      }
    >
      <label htmlFor="hello-note" className="visually-hidden">
        Your note to {first}
      </label>
      <textarea
        id="hello-note"
        data-autofocus
        className={styles.note}
        value={note}
        maxLength={1000}
        onChange={(e) => {
          setNote(e.target.value);
        }}
        readOnly={Boolean(blocked)}
      />
      {blocked && (
        <Notice tone="missing" title="Your note was not sent" className={styles.notice}>
          {blocked} Begin can&apos;t deliver notes between students until the server adds intro
          requests.{' '}
          {links.length > 0 ? (
            <>
              You can reach {first} through{' '}
              {links.map((l, i) => (
                <span key={l.id}>
                  {i > 0 && ', '}
                  <a href={l.url} target="_blank" rel="noreferrer noopener">
                    {l.platform === 'x'
                      ? 'Twitter'
                      : l.platform === 'website'
                        ? 'their portfolio'
                        : l.platform.charAt(0).toUpperCase() + l.platform.slice(1)}
                  </a>
                </span>
              ))}
              .
            </>
          ) : person.isPending ? null : (
            <>{first} hasn&apos;t shared any links yet.</>
          )}
        </Notice>
      )}
    </Dialog>
  );
}
