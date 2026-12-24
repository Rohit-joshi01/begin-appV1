import { Button } from '~/components/ui/Button';
import { Bullet, Chip } from '~/components/ui/Chip';
import { PersonCharacter } from '~/components/shared/PersonAvatar';
import { academicLine, hoursLabel } from '~/lib/profile-format';
import type { Match } from './api';
import { whyYouTwo } from './api';
import styles from './PersonCard.module.css';

/** A "Today's five" card: character on a ground line, name, one-liner, why you match. */
export function PersonCard({
  match,
  oneLiner,
  saved,
  onOpen,
  onHello,
  onSave,
}: {
  match: Match;
  oneLiner: string | null;
  saved: boolean;
  onOpen: () => void;
  onHello: () => void;
  onSave: () => void;
}) {
  const p = match.person;
  const hours = hoursLabel(p.head.hours);
  return (
    <article className={styles.card}>
      <button
        type="button"
        className={styles.open}
        onClick={onOpen}
        aria-label={`Open ${p.name}'s page`}
      >
        <span className={styles.stage}>
          <PersonCharacter id={p.userId} skills={p.skills} className={styles.character} />
        </span>
        <span className={styles.body}>
          <span className={styles.name}>{p.name}</span>
          <span className={styles.academic}>
            {academicLine(p.head) || p.location || 'On Begin'}
          </span>
          <span className={styles.oneLiner}>
            {oneLiner ??
              (p.skills.length ? `Into ${p.skills.slice(0, 2).join(' and ')}.` : 'Just joined.')}
          </span>
        </span>
      </button>
      <div className={styles.lower}>
        <Bullet lead="Why you two:">{whyYouTwo(match)}</Bullet>
        <div className={styles.chips}>
          {hours && <Chip>{hours}</Chip>}
          <Chip>{p.head.availability ?? 'Just exploring'}</Chip>
        </div>
        <div className={styles.actions}>
          <Button onClick={onHello} className={styles.hello}>
            Say hello
          </Button>
          <Button variant="secondary" onClick={onSave} aria-pressed={saved}>
            {saved ? 'Saved' : 'Save'}
          </Button>
        </div>
      </div>
    </article>
  );
}
