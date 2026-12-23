import type { LucideIcon } from 'lucide-react';
import { Link } from 'react-router';
import styles from './MenuRow.module.css';

/** "Requests / Nothing waiting" rows in the Your day column. */
export function MenuRow({
  to,
  icon: Icon,
  title,
  detail,
  highlight,
}: {
  to: string;
  icon: LucideIcon;
  title: string;
  detail: string;
  highlight?: boolean;
}) {
  return (
    <Link to={to} className={styles.row} data-highlight={highlight || undefined}>
      <span className={styles.icon}>
        <Icon aria-hidden="true" />
      </span>
      <span className={styles.text}>
        <span className={styles.title}>{title}</span>
        <span className={styles.detail}>{detail}</span>
      </span>
    </Link>
  );
}
