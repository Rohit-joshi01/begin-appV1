import type { ReactNode } from 'react';
import { cx } from '~/lib/cx';
import styles from './Chip.module.css';

export type ChipTone = 'surface' | 'ink' | 'coral' | 'outline' | 'white';

export function Chip({
  tone = 'surface',
  children,
  className,
}: {
  tone?: ChipTone;
  children: ReactNode;
  className?: string;
}) {
  return <span className={cx(styles.chip, styles[tone], className)}>{children}</span>;
}

export function ChipList({
  children,
  label,
  className,
}: {
  children: ReactNode;
  label?: string;
  className?: string;
}) {
  return (
    <div
      className={cx(styles.list, className)}
      role={label ? 'list' : undefined}
      aria-label={label}
    >
      {children}
    </div>
  );
}

/** Coral-bulleted line such as "Why you two: Dev can help with Motion." */
export function Bullet({
  lead,
  children,
  className,
}: {
  lead?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <p className={cx(styles.bullet, className)}>
      <span className={styles.dot} aria-hidden="true" />
      <span>
        {lead && <strong className={styles.lead}>{lead} </strong>}
        {children}
      </span>
    </p>
  );
}
