import { Heart, Pin } from 'lucide-react';
import type { ReactNode } from 'react';
import styles from './ActivityCard.module.css';

export interface PostActionsProps {
  liked: boolean;
  /** Left out, with Save, when there is nothing to point at yet (a venture without a page). */
  onLike?: () => void;
  saved: boolean;
  /** Left out when there is nothing to save yet (a venture without a page). */
  onSave?: () => void;
  /** The post's main action on the right (Say hello, Message…). */
  action?: ReactNode;
}

/** Like and Save under a feed post, with its main action on the right. */
export function PostActions({ liked, onLike, saved, onSave, action }: PostActionsProps) {
  return (
    <footer className={styles.actions}>
      {onLike && (
        <button
          type="button"
          className={`${styles.action} ${styles.like}`}
          aria-pressed={liked}
          onClick={onLike}
        >
          <Heart aria-hidden="true" fill={liked ? 'currentColor' : 'none'} />
          {liked ? 'Liked' : 'Like'}
        </button>
      )}
      {onSave && (
        <button type="button" className={styles.action} aria-pressed={saved} onClick={onSave}>
          <Pin aria-hidden="true" fill={saved ? 'currentColor' : 'none'} />
          {saved ? 'Saved' : 'Save'}
        </button>
      )}
      {action && <span className={styles.primary}>{action}</span>}
    </footer>
  );
}
