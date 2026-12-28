import { Chip } from '~/components/ui/Chip';
import { PersonCharacter } from '~/components/shared/PersonAvatar';
import { bannerBackground } from '~/lib/banners';
import { cx } from '~/lib/cx';
import type { ProfileDraft } from './api';
import styles from './ProfilePreview.module.css';

function hostname(url: string) {
  try {
    return new URL(/^https?:\/\//.test(url) ? url : `https://${url}`).hostname;
  } catch {
    return url;
  }
}

/** "Your page, as people near you see it" — fills in live as the form changes. */
export function ProfilePreview({
  draft,
  userId,
  caption = true,
  className,
}: {
  draft: ProfileDraft;
  userId: string;
  caption?: boolean;
  className?: string;
}) {
  const branch = draft.hideBranch ? '' : draft.branch.trim();
  const year = draft.hideYear ? '' : draft.year.trim();
  const line = [
    branch || (draft.hideBranch ? '' : 'Your branch'),
    year && `${year.replace(/\s*year$/i, '')} year`,
    draft.college.trim() || 'your college',
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <div className={className}>
      <section className={styles.card} aria-label="Live preview of your page">
        <p className={styles.kicker}>Your page, as people near you see it</p>
        <div className={styles.art} style={{ background: bannerBackground(draft.banner) }}>
          <PersonCharacter id={userId} skills={draft.skills} className={styles.character} />
        </div>
        <h3 className={cx(styles.name, !draft.name.trim() && styles.placeholder)}>
          {draft.name.trim() || 'Your name'}
        </h3>
        <p className={styles.line}>{line}</p>
        <div className={styles.chips}>
          <Chip tone="ink">{draft.hours ? `${draft.hours} hours a week` : 'Hours a week'}</Chip>
          <Chip tone="white">{draft.availability ?? 'Just exploring'}</Chip>
        </div>
        <dl className={styles.facts}>
          <div>
            <dt>Can help with</dt>
            <dd className={cx(!draft.skills.length && styles.placeholder)}>
              {draft.skills.length ? draft.skills.join(', ') : 'Your skills appear here'}
            </dd>
          </div>
          {draft.lookingFor.length > 0 && (
            <div>
              <dt>Looking for</dt>
              <dd>{draft.lookingFor.join(', ')}</dd>
            </div>
          )}
          <div>
            <dt>Something you made</dt>
            <dd className={cx(!draft.madeLink.trim() && styles.placeholder)}>
              {draft.madeLink.trim() ? hostname(draft.madeLink.trim()) : 'Your first piece of work'}
            </dd>
          </div>
        </dl>
      </section>
      {caption && <p className={styles.caption}>Preview. It fills in as you type.</p>}
    </div>
  );
}
