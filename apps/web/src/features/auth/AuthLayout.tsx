import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Logo } from '~/components/navigation/Logo';
import { RoundTableScene } from '~/components/illustrations/Scenes';
import styles from './AuthLayout.module.css';

/** Split screen: the form on white, the coral "Your seat is waiting." panel on the right. */
export function AuthLayout({
  children,
  switchPrompt,
  switchLabel,
  switchTo,
}: {
  children: ReactNode;
  switchPrompt: string;
  switchLabel: string;
  switchTo: string;
}) {
  return (
    <div className={styles.page}>
      <div className={styles.formSide}>
        <header className={styles.header}>
          <Logo />
          <p className={styles.switch}>
            <span>{switchPrompt}</span>
            <Link to={switchTo} className={styles.switchLink}>
              {switchLabel}
            </Link>
          </p>
        </header>
        <main className={styles.main}>{children}</main>
      </div>
      <aside className={styles.panel} aria-hidden="true">
        <div className={styles.panelText}>
          <p className={styles.panelTitle}>Your seat is waiting.</p>
          <p className={styles.panelBody}>Make a page and the people near you can find you.</p>
        </div>
        <div className={styles.panelArt}>
          <RoundTableScene />
        </div>
      </aside>
    </div>
  );
}
