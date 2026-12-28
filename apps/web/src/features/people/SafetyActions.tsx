import { useQueryClient } from '@tanstack/react-query';
import { ShieldOff } from 'lucide-react';
import { useState } from 'react';
import { useApi } from '~/app/providers/ApiProvider';
import { Button } from '~/components/ui/Button';
import { Notice } from '~/components/ui/Feedback';
import { describeError } from '~/lib/api-error';
import { firstName } from '~/lib/character';
import { qk } from '~/lib/query-keys';
import { useUi } from '~/stores/StoresProvider';
import { blockPerson } from './discovery';
import styles from './PersonPanel.module.css';

/** Block, at the end of a person's panel. */
export function SafetyActions({
  userId,
  name,
  onBlocked,
}: {
  userId: string;
  name: string;
  onBlocked: () => void;
}) {
  const api = useApi();
  const qc = useQueryClient();
  const toast = useUi((s) => s.toast);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const first = firstName(name);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(describeError(e));
    } finally {
      setBusy(false);
    }
  }

  const block = () =>
    run(async () => {
      await blockPerson(api, userId);
      await Promise.all(
        [qk.discoverAll, qk.connectionsAll, qk.blocks, qk.conversations, ['people']].map((key) =>
          qc.invalidateQueries({ queryKey: key }),
        ),
      );
      toast(`${first} is blocked. You won’t see each other on Begin.`);
      onBlocked();
    });

  return (
    <section className={styles.section} aria-label="Safety">
      {!confirming && (
        <div className={styles.safety}>
          <Button
            variant="ghost"
            size="sm"
            icon={<ShieldOff size={16} />}
            onClick={() => {
              setConfirming(true);
            }}
          >
            Block {first}
          </Button>
        </div>
      )}
      {confirming && (
        <Notice tone="info" title={`Block ${first}?`}>
          You won’t see each other in People, search or Messages, and any request between you is
          removed. {first} isn’t told. You can unblock in Settings.
          <div className={styles.safety}>
            <Button size="sm" onClick={() => void block()} disabled={busy}>
              {busy ? 'Blocking…' : `Block ${first}`}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setConfirming(false);
              }}
            >
              Cancel
            </Button>
          </div>
        </Notice>
      )}
      {error && (
        <Notice tone="error" title="That didn’t work">
          {error}
        </Notice>
      )}
    </section>
  );
}
