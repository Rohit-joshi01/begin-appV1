import { Pin } from 'lucide-react';
import { Link } from 'react-router';
import { LoadingRows, QueryError } from '~/components/ui/Feedback';
import { parseAskDescription } from '~/lib/ask-format';
import { hoursLabel } from '~/lib/profile-format';
import { parseVentureDescription } from '~/lib/venture-format';
import { savedHref, savedKey, type SavedItem } from '../saved/api';
import { useSaved } from '../saved/useSaved';
import styles from './SavedPosts.module.css';
import card from './Settings.module.css';

function detail(item: SavedItem): string {
  if (item.kind === 'venture') {
    return ['Venture', parseVentureDescription(item.description).oneLine]
      .filter(Boolean)
      .join(' · ');
  }
  const hours = parseAskDescription(item.description).hours;
  return [item.ventureName, item.open ? hoursLabel(hours) : 'Closed'].filter(Boolean).join(' · ');
}

/**
 * "Saved": every venture and ask you pressed Save on, from any team, as tiles that open it.
 * Saves are on your account, so they follow you to other devices.
 */
export function SavedPosts() {
  const saves = useSaved();
  const { query } = saves;
  const items = query.data ?? [];

  return (
    <section className={`${card.card} ${styles.wide}`} aria-labelledby="saved">
      <div className={card.cardHead}>
        <h2 id="saved">Saved</h2>
        <span className={card.muted}>On your account</span>
      </div>
      {query.isPending ? (
        <LoadingRows rows={1} height={104} label="Loading saved posts" />
      ) : query.isError ? (
        <QueryError error={query.error} onRetry={() => void query.refetch()} />
      ) : items.length === 0 ? (
        <p className={card.muted}>
          Nothing saved yet. Press Save on a post in <Link to="/app">Today</Link> and it shows up
          here.
        </p>
      ) : (
        <ul className={styles.tiles}>
          {items.map((item) => {
            const href = savedHref(item);
            const text = (
              <>
                <span className={styles.title}>{item.title}</span>
                <span className={card.muted}>{detail(item)}</span>
              </>
            );
            return (
              <li key={savedKey(item)} className={styles.tile}>
                {/* A closed ask has no page to open any more. */}
                {href ? (
                  <Link to={href} className={styles.text}>
                    {text}
                  </Link>
                ) : (
                  <span className={styles.text}>{text}</span>
                )}
                <button
                  type="button"
                  className={styles.remove}
                  aria-label={`Remove ${item.title} from saved`}
                  title="Remove from saved"
                  onClick={() => {
                    saves.toggle(item);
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
