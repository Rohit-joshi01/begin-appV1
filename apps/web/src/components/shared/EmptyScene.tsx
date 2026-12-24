import type { ReactNode } from 'react';
import type { CharacterLook } from '~/lib/character';
import { GroundScene } from '../illustrations/Scenes';
import styles from './EmptyScene.module.css';

/** The large illustrated empty states: "Nothing waiting at your gate", "Your seat is saved". */
export function EmptyScene({
  title,
  body,
  action,
  building,
  look,
}: {
  title: string;
  body: ReactNode;
  action?: ReactNode;
  building: ReactNode;
  look: Partial<CharacterLook>;
}) {
  return (
    <section className={styles.card}>
      <h2 className={styles.title}>{title}</h2>
      <p className={styles.body}>{body}</p>
      {action && <div className={styles.action}>{action}</div>}
      <div className={styles.art}>
        <GroundScene building={building} look={look} />
      </div>
    </section>
  );
}
