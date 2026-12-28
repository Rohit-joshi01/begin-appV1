import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Logo } from '~/components/navigation/Logo';
import { RoundTableScene } from '~/components/illustrations/Scenes';
import styles from './AuthLayout.module.css';

export const authSwitchClass = styles.switchLink;

export function AuthSwitchLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className={authSwitchClass}>
      {children}
    </Link>
  );
}

/** Split screen: the form on white, the coral "Your seat is waiting." panel on the right. */
export function AuthLayout({
  children,
  switchPrompt,
  switchControl,
}: {
  children: ReactNode;
  switchPrompt: string;
  /** The way out beside the prompt: an `AuthSwitchLink`, or a form with `authSwitchClass`. */
  switchControl: ReactNode;
}) {
  return (
    <div className={styles.page}>
      <div className={styles.formSide}>
        <header className={styles.header}>
          <Logo />
          <div className={styles.switch}>
            <span>{switchPrompt}</span>
            {switchControl}
          </div>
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
