import { useQuery } from '@tanstack/react-query';
import { Pin } from 'lucide-react';
import { Link } from 'react-router';
import { useApi } from '~/app/providers/ApiProvider';
import { LoadingRows, QueryError } from '~/components/ui/Feedback';
import { hoursLabel } from '~/lib/profile-format';
import { queries } from '~/lib/queries';
import { useLocal, useUi } from '~/stores/StoresProvider';
import { isOpen, type Ask } from '../ventures/api';
import styles from './SavedAsks.module.css';
import card from './Settings.module.css';

const PREFIX = 'ask:';

/** The asks saved in this browser, latest save first. Asks you can no longer see are left out. */
export function savedAsks(saved: Record<string, true>, asks: readonly Ask[]): Ask[] {
  const byId = new Map(asks.map((a) => [a.id, a]));
  return Object.keys(saved)
    .filter((key) => key.startsWith(PREFIX))
    .reverse()
    .flatMap((key) => byId.get(key.slice(PREFIX.length)) ?? []);
}

/** "Saved": every ask you pressed Save on, as tiles that open the ask. */
export function SavedAsks() {
  const api = useApi();
  const ventures = useQuery(queries.ventures(api));
  const saved = useLocal((s) => s.saved);
  const toggleSaved = useLocal((s) => s.toggleSaved);
  const toast = useUi((s) => s.toast);
  const asks = savedAsks(
    saved,
    (ventures.data ?? []).flatMap((v) => v.asks),
  );

  return (
    <section className={`${card.card} ${styles.wide}`} aria-labelledby="saved">
      <div className={card.cardHead}>
        <h2 id="saved">Saved</h2>
        <span className={card.muted}>Kept on this device</span>
      </div>
      {ventures.isPending ? (
        <LoadingRows rows={1} height={104} label="Loading saved asks" />
      ) : ventures.isError ? (
        <QueryError error={ventures.error} onRetry={() => void ventures.refetch()} />
      ) : asks.length === 0 ? (
        <p className={card.muted}>
          Nothing saved yet. Press Save on an ask in <Link to="/app">Today</Link> and it shows up
          here.
        </p>
      ) : (
        <ul className={styles.tiles}>
          {asks.map((ask) => {
            const text = (
              <>
                <span className={styles.title}>{ask.title}</span>
                <span className={card.muted}>
                  {[ask.ventureName, isOpen(ask) ? hoursLabel(ask.details.hours) : 'Closed']
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </>
            );
            return (
              <li key={ask.id} className={styles.tile}>
                {/* A closed ask has no page to open any more. */}
                {isOpen(ask) ? (
                  <Link to={`/app/open-calls?ask=${ask.id}`} className={styles.text}>
                    {text}
                  </Link>
                ) : (
                  <span className={styles.text}>{text}</span>
                )}
                <button
                  type="button"
                  className={styles.remove}
                  aria-label={`Remove ${ask.title} from saved`}
                  title="Remove from saved"
                  onClick={() => {
                    toggleSaved(`${PREFIX}${ask.id}`);
                    toast('Removed from saved', 'info');
                  }}
                >
                  <Pin aria-hidden="true" size={16} fill="currentColor" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
