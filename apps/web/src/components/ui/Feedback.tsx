import { AlertCircle, Info } from 'lucide-react';
import type { ReactNode } from 'react';
import { describeError } from '~/lib/api-error';
import { cx } from '~/lib/cx';
import { Button } from './Button';
import styles from './Feedback.module.css';

/** Friendly, illustration-led empty state ("Nothing waiting at your gate"). */
export function EmptyState({
  title,
  body,
  illustration,
  action,
  className,
}: {
  title: string;
  body?: ReactNode;
  illustration?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <section className={cx(styles.empty, className)}>
      <h2 className={styles.emptyTitle}>{title}</h2>
      {body && <p className={styles.emptyBody}>{body}</p>}
      {action && <div className={styles.emptyAction}>{action}</div>}
      {illustration && <div className={styles.emptyArt}>{illustration}</div>}
    </section>
  );
}

/** Inline notice. `missing` marks an honest "the backend can't do this yet" message. */
export function Notice({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: 'info' | 'error' | 'missing';
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  const Icon = tone === 'error' ? AlertCircle : Info;
  return (
    <div
      className={cx(styles.notice, styles[tone], className)}
      role={tone === 'error' ? 'alert' : 'note'}
    >
      <Icon aria-hidden="true" className={styles.icon} />
      <div>
        {title && <p className={styles.noticeTitle}>{title}</p>}
        <div className={styles.noticeBody}>{children}</div>
      </div>
    </div>
  );
}

export function QueryError({
  error,
  onRetry,
  className,
}: {
  error: unknown;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <Notice tone="error" className={className}>
      {describeError(error)}
      {onRetry && (
        <>
          {' '}
          <Button variant="link" onClick={onRetry}>
            Try again
          </Button>
        </>
      )}
    </Notice>
  );
}

export function Skeleton({
  height = 16,
  width = '100%',
  radius = 8,
  className,
}: {
  height?: number;
  width?: number | string;
  radius?: number;
  className?: string;
}) {
  return (
    <span
      className={cx(styles.skeleton, className)}
      style={{ height, width, borderRadius: radius }}
      aria-hidden="true"
    />
  );
}

export function LoadingRows({
  rows = 3,
  height = 72,
  label = 'Loading',
}: {
  rows?: number;
  height?: number;
  label?: string;
}) {
  return (
    <div className={styles.rows} role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} height={height} radius={14} />
      ))}
    </div>
  );
}
