import { Link } from 'react-router';
import { LogoMark } from '~/components/illustrations/BrandMarks';
import { cx } from '~/lib/cx';
import styles from './Logo.module.css';

/** The "b" bracket mark plus wordmark used on the marketing site and auth screens. */
export function Logo({
  to = '/',
  mark = true,
  className,
}: {
  to?: string;
  mark?: boolean;
  className?: string;
}) {
  return (
    <Link to={to} className={cx(styles.logo, className)} aria-label="Begin home">
      {mark && <LogoMark className={styles.mark} />}
      <span className={styles.word}>begin</span>
    </Link>
  );
}
