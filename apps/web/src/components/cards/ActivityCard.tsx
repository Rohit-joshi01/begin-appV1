import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Chip } from '../ui/Chip';
import { Monogram } from './Monogram';
import { PostActions, type PostActionsProps } from './PostActions';
import { useOpenOnClick } from './useOpenOnClick';
import styles from './ActivityCard.module.css';

export interface ActivityCardProps extends PostActionsProps {
  ventureName: string;
  ventureHref: string;
  kind: string;
  badge: { label: string; tone: 'coral' | 'surface' };
  date: string;
  /** A sentence ("We need a design...") or a headline ("Notes bot started a page"). */
  body: ReactNode;
  headline?: boolean;
  meta?: string | null;
  tags?: { label: string; strong?: boolean }[];
  /** The ⋯ menu on a post you can manage (Delete…). */
  menu?: ReactNode;
}

/**
 * A post from one of your own ventures: venture identity, activity type, body, tags, then Like
 * and Save. Laid out like other teams' posts (PostCard): a 44px picture column, then the post.
 * Clicking the card opens the venture.
 */
export function ActivityCard({
  ventureName,
  ventureHref,
  kind,
  badge,
  date,
  body,
  headline,
  meta,
  tags,
  menu,
  ...actions
}: ActivityCardProps) {
  const open = useOpenOnClick(ventureHref);
  return (
    // Pointer shortcut only: the venture name link is the keyboard and screen reader route.
    <article className={styles.card} onClick={open}>
      <Monogram name={ventureName} size={44} />
      <div className={styles.main}>
        <header className={styles.head}>
          <div className={styles.who}>
            <Link to={ventureHref} className={styles.name}>
              {ventureName}
            </Link>
            <span className={styles.kind}>{kind}</span>
          </div>
          <span className={styles.badges}>
            <Chip tone={badge.tone}>{badge.label}</Chip>
            <time className={styles.date}>{date}</time>
            {menu}
          </span>
        </header>
        {headline ? (
          <h3 className={styles.headline}>{body}</h3>
        ) : (
          <p className={styles.body}>{body}</p>
        )}
        {meta && <p className={styles.meta}>{meta}</p>}
        {tags && tags.length > 0 && (
          <div className={styles.tags}>
            {tags.map((t) => (
              <Chip key={t.label} tone={t.strong ? 'ink' : 'surface'}>
                {t.label}
              </Chip>
            ))}
          </div>
        )}
        <PostActions {...actions} />
      </div>
    </article>
  );
}
