import { Button } from '~/components/ui/Button';
import { Bullet, Chip } from '~/components/ui/Chip';
import { PersonCharacter } from '~/components/shared/PersonAvatar';
import { bannerBackground, type ProfileBanner } from '~/lib/banners';
import { personHover } from '~/lib/person-hover';
import { academicLine, hoursLabel } from '~/lib/profile-format';
import type { Match } from './api';
import { whyYouTwo } from './api';
import styles from './PersonCard.module.css';

/** A "Today's five" card: character on a ground line, name, one-liner, why you match. */
export function PersonCard({
  match,
  oneLiner,
  onOpen,
  onHello,
  place,
  why,
  primary,
  banner,
}: {
  match: Match;
  oneLiner: string | null;
  onOpen: () => void;
  onHello: () => void;
  /** "About 3 km away · Galotias University": only what they chose to share. */
  place?: string | null;
  /** The server's explanation; defaults to the skill-based sentence. */
  why?: string;
  /** Replaces "Say hello" once there is a connection (Requested, Accept, Message). */
  primary?: { label: string; onClick: () => void; disabled?: boolean };
  /** Their chosen banner, once their full profile has loaded; plain until then. */
  banner?: ProfileBanner | undefined;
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
        <span
          className={styles.stage}
          style={banner ? { background: bannerBackground(banner) } : undefined}
        >
          <PersonCharacter id={p.userId} skills={p.skills} className={styles.character} />
        </span>
        <span className={styles.body}>
          <span className={styles.name} {...personHover(p.userId)}>
            {p.name}
          </span>
          <span className={styles.academic}>
            {academicLine(p.head) || p.location || 'On Begin'}
          </span>
          {place && <span className={styles.place}>{place}</span>}
          <span className={styles.oneLiner}>
            {oneLiner ??
              (p.skills.length ? `Into ${p.skills.slice(0, 2).join(' and ')}.` : 'Just joined.')}
          </span>
        </span>
      </button>
      <div className={styles.lower}>
        <Bullet lead="Why you two:">{why ?? whyYouTwo(match)}</Bullet>
        <div className={styles.chips}>
          {hours && <Chip>{hours}</Chip>}
          <Chip>{p.head.availability ?? 'Just exploring'}</Chip>
        </div>
        <div className={styles.actions}>
          <Button
            onClick={primary?.onClick ?? onHello}
            disabled={primary?.disabled}
            className={styles.hello}
          >
            {primary?.label ?? 'Say hello'}
          </Button>
        </div>
      </div>
    </article>
  );
}
