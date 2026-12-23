import { Heart, MessageSquare, Pin } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Chip } from '../ui/Chip';
import { Monogram } from './Monogram';
import styles from './ActivityCard.module.css';

export interface ActivityCardProps {
  ventureName: string;
  ventureHref: string;
  kind: string;
  badge: { label: string; tone: 'coral' | 'surface' };
  date: string;
  /** A sentence ("We need a design...") or a headline ("Notes bot needs help: ..."). */
  body: ReactNode;
  headline?: boolean;
  meta?: string | null;
  tags?: { label: string; strong?: boolean }[];
  related: boolean;
  saved: boolean;
  onRelate: () => void;
  onSave: () => void;
  action?: ReactNode;
}

/** A feed item: venture identity, activity type, body, tags and Relate / See venture / Save. */
export function ActivityCard(p: ActivityCardProps) {
  return (
    <article className={styles.card}>
      <header className={styles.head}>
        <Monogram name={p.ventureName} />
        <div className={styles.who}>
          <Link to={p.ventureHref} className={styles.name}>
            {p.ventureName}
          </Link>
          <span className={styles.kind}>{p.kind}</span>
        </div>
        <span className={styles.badges}>
          <Chip tone={p.badge.tone}>{p.badge.label}</Chip>
          <time className={styles.date}>{p.date}</time>
        </span>
      </header>
      {p.headline ? (
        <h3 className={styles.headline}>{p.body}</h3>
      ) : (
        <p className={styles.body}>{p.body}</p>
      )}
      {p.meta && <p className={styles.meta}>{p.meta}</p>}
      {p.tags && p.tags.length > 0 && (
        <div className={styles.tags}>
          {p.tags.map((t) => (
            <Chip key={t.label} tone={t.strong ? 'ink' : 'surface'}>
              {t.label}
            </Chip>
          ))}
        </div>
      )}
      <footer className={styles.actions}>
        <button
          type="button"
          className={styles.action}
          aria-pressed={p.related}
          onClick={p.onRelate}
        >
          <Heart aria-hidden="true" fill={p.related ? 'currentColor' : 'none'} />
          Relate
        </button>
        <Link to={p.ventureHref} className={styles.action}>
          <MessageSquare aria-hidden="true" />
          See venture
        </Link>
        <button type="button" className={styles.action} aria-pressed={p.saved} onClick={p.onSave}>
          <Pin aria-hidden="true" fill={p.saved ? 'currentColor' : 'none'} />
          {p.saved ? 'Saved' : 'Save'}
        </button>
        {p.action && <span className={styles.primary}>{p.action}</span>}
      </footer>
    </article>
  );
}
