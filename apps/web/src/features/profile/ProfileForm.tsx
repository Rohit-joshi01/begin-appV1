import { TextField } from '~/components/ui/Field';
import { Segmented } from '~/components/ui/Segmented';
import { TagInput } from '~/components/ui/TagInput';
import { Toggle } from '~/components/ui/Toggle';
import { cx } from '~/lib/cx';
import { AVAILABILITY, type Availability } from '~/lib/profile-format';
import { AllowIntrosToggle } from '../settings/AllowIntrosToggle';
import type { ProfileDraft } from './api';
import { BannerPicker } from './BannerPicker';
import { CollegeField } from './CollegeField';
import styles from './ProfileForm.module.css';

export interface ProfileFormProps {
  draft: ProfileDraft;
  onChange: (next: ProfileDraft) => void;
  errors: Record<string, string>;
  /** `cards` is the My page layout; `sections` is the onboarding layout. */
  layout?: 'sections' | 'cards';
  /** Mark the fields "Finish my page" needs (see REQUIRED_FIELDS in schema.ts). */
  markRequired?: boolean;
}

/** The fields of "Make your page" and "My page", grouped as in the recording. */
export function ProfileForm({
  draft,
  onChange,
  errors,
  layout = 'sections',
  markRequired = false,
}: ProfileFormProps) {
  const set = <K extends keyof ProfileDraft>(key: K, value: ProfileDraft[K]) => {
    onChange({ ...draft, [key]: value });
  };
  const setLink = (key: keyof ProfileDraft['links'], value: string) => {
    onChange({ ...draft, links: { ...draft.links, [key]: value } });
  };
  const group = cx(styles.group, layout === 'cards' && styles.card);
  return (
    <div className={cx(styles.form, layout === 'cards' && styles.cards)}>
      {/* Banner choice lives on My page only; onboarding keeps the default. */}
      {layout === 'cards' && (
        <section className={cx(group, styles.wide)} aria-labelledby="pf-banner">
          <div className={styles.groupHead}>
            <h2 id="pf-banner" className={styles.groupTitle}>
              Banner
            </h2>
            <span className={styles.aside}>The colour behind you on your page</span>
          </div>
          <BannerPicker
            value={draft.banner}
            onChange={(banner) => {
              set('banner', banner);
            }}
            labelledBy="pf-banner"
          />
        </section>
      )}
      <section className={cx(group, styles.wide)} aria-labelledby="pf-about">
        <div className={styles.groupHead}>
          <h2 id="pf-about" className={styles.groupTitle}>
            About you
          </h2>
          {layout === 'cards' && <span className={styles.aside}>Short answers are fine</span>}
        </div>
        <div className={styles.grid}>
          <TextField
            label="Full name"
            fieldClassName={styles.span2}
            value={draft.name}
            onChange={(e) => {
              set('name', e.target.value);
            }}
            error={errors.name}
            autoComplete="name"
            maxLength={100}
            required={markRequired}
          />
          <CollegeField
            value={draft.college}
            onChange={(college) => {
              set('college', college);
            }}
            error={errors.college}
            required={markRequired}
          />
          <TextField
            label="Year"
            value={draft.year}
            onChange={(e) => {
              set('year', e.target.value);
            }}
            error={errors.year}
            placeholder="Second year"
            maxLength={20}
            required={markRequired}
          />
          <TextField
            label="Branch"
            value={draft.branch}
            onChange={(e) => {
              set('branch', e.target.value);
            }}
            error={errors.branch}
            placeholder="Computer science"
            maxLength={40}
            required={markRequired}
          />
          <TextField
            label="Weekly hours you can give"
            type="number"
            inputMode="numeric"
            min={0}
            max={60}
            value={draft.hours ?? ''}
            onChange={(e) => {
              set(
                'hours',
                e.target.value === ''
                  ? null
                  : Math.max(0, Math.min(60, Math.trunc(Number(e.target.value)))),
              );
            }}
            error={errors.hours}
          />
          <TextField
            label={layout === 'cards' ? 'Short bio, up to 280 characters' : 'Bio'}
            fieldClassName={styles.span2}
            value={draft.about}
            onChange={(e) => {
              set('about', e.target.value);
            }}
            error={errors.about}
            placeholder="What are you working on or curious about?"
            maxLength={280}
            required={markRequired}
            showCount={layout === 'cards'}
          />
        </div>
      </section>

      <section className={group} aria-labelledby="pf-bring">
        <h2 id="pf-bring" className={styles.groupTitle}>
          What you bring
        </h2>
        <div className={styles.stack}>
          <TagInput
            label="Skills"
            value={draft.skills}
            onChange={(v) => {
              set('skills', v);
            }}
            placeholder="Add a skill and press enter"
            error={errors.skills}
            required={markRequired}
          />
          <TagInput
            label="Interests"
            value={draft.interests}
            onChange={(v) => {
              set('interests', v);
            }}
            placeholder="Add an interest and press enter"
          />
        </div>
      </section>

      <section className={group} aria-labelledby="pf-want">
        <h2 id="pf-want" className={styles.groupTitle}>
          What you want
        </h2>
        <div className={styles.stack}>
          <TagInput
            label="Looking for"
            value={draft.lookingFor}
            onChange={(v) => {
              set('lookingFor', v);
            }}
            placeholder="A designer, a co-founder"
            max={8}
          />
          <TextField
            label="Something you made"
            value={draft.madeLink}
            onChange={(e) => {
              set('madeLink', e.target.value);
            }}
            error={errors.madeLink}
            placeholder="Paste a link (optional)"
            inputMode="url"
          />
          <Segmented<Availability | 'none'>
            label="Availability"
            options={AVAILABILITY.map((a) => ({ value: a, label: a }))}
            value={draft.availability ?? 'none'}
            onChange={(v) => {
              set('availability', v === 'none' ? null : v);
            }}
            size="sm"
          />
        </div>
      </section>

      <section className={group} aria-labelledby="pf-links">
        <h2 id="pf-links" className={styles.groupTitle}>
          Links
        </h2>
        <div className={styles.grid}>
          <TextField
            label="LinkedIn"
            value={draft.links.linkedin}
            onChange={(e) => {
              setLink('linkedin', e.target.value);
            }}
            error={errors['links.linkedin']}
            placeholder="linkedin.com/in/"
            inputMode="url"
          />
          <TextField
            label="GitHub"
            value={draft.links.github}
            onChange={(e) => {
              setLink('github', e.target.value);
            }}
            error={errors['links.github']}
            placeholder="github.com/"
            inputMode="url"
          />
          <TextField
            label="Twitter"
            value={draft.links.x}
            onChange={(e) => {
              setLink('x', e.target.value);
            }}
            error={errors['links.x']}
            placeholder="twitter.com/"
            inputMode="url"
          />
          <TextField
            label="Portfolio"
            value={draft.links.website}
            onChange={(e) => {
              setLink('website', e.target.value);
            }}
            error={errors['links.website']}
            placeholder="https://"
            inputMode="url"
          />
        </div>
      </section>

      <section className={group} aria-labelledby="pf-privacy">
        <h2 id="pf-privacy" className={styles.groupTitle}>
          Privacy
        </h2>
        <div>
          <Toggle
            label="Hide my year"
            description="Others will not see which year you are in."
            checked={draft.hideYear}
            onChange={(v) => {
              set('hideYear', v);
            }}
          />
          <Toggle
            label="Hide my branch"
            description="Others will not see your branch."
            checked={draft.hideBranch}
            onChange={(v) => {
              set('hideBranch', v);
            }}
          />
          <AllowIntrosToggle />
          <Toggle
            label="Show my page on campus"
            description="When off, you are left out of People and search."
            checked={draft.isPublic}
            onChange={(v) => {
              set('isPublic', v);
            }}
          />
        </div>
      </section>
    </div>
  );
}
