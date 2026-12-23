import { useState } from 'react';
import { Logo } from '~/components/navigation/Logo';
import { Character } from '~/components/illustrations/Character';
import { Button } from '~/components/ui/Button';
import { Notice } from '~/components/ui/Feedback';
import { describeError } from '~/lib/api-error';
import { cx } from '~/lib/cx';
import { useExtras, useLocal } from '~/stores/StoresProvider';
import type { ProfileExtras } from '~/stores/local';
import type { Profile } from '~/types/api';
import { draftFromProfile, type ProfileDraft } from '../profile/api';
import { ProfileForm } from '../profile/ProfileForm';
import { ProfilePreview } from '../profile/ProfilePreview';
import { validateDraft } from '../profile/schema';
import { useSaveProfile } from '../profile/useSaveProfile';
import styles from './Onboarding.module.css';

const STEPS = ['Your start', 'Your page', 'Your campus'] as const;

type Start = NonNullable<ProfileExtras['start']>;

const STARTS: { value: Start; title: string; body: string }[] = [
  {
    value: 'idea',
    title: 'I have an idea',
    body: 'Make a venture page and ask for the help you need.',
  },
  {
    value: 'join',
    title: 'I want to join a team',
    body: 'Show what you make and find a venture to work on.',
  },
  { value: 'both', title: 'Both', body: 'Run your own page and help on other ones.' },
];

function StartArt({ value }: { value: Start }) {
  if (value === 'idea')
    return <Character hair="beanie" prop="circuit" className={styles.startCharacter} />;
  if (value === 'join')
    return <Character hair="bob" prop="notebook" className={styles.startCharacter} />;
  return (
    <span className={styles.pair}>
      <Character hair="beanie" prop="circuit" className={styles.startCharacter} />
      <Character hair="bun" prop="sketchpad" className={styles.startCharacter} />
    </span>
  );
}

export function Onboarding({
  user,
  profile,
}: {
  user: { id: string; name: string };
  profile: Profile | null;
}) {
  const extras = useExtras(user.id);
  const setExtras = useLocal((s) => s.setExtras);
  const [step, setStep] = useState(0);
  const [start, setStart] = useState<Start>(extras.start ?? 'idea');
  const [draft, setDraft] = useState<ProfileDraft>(() => draftFromProfile(user, profile, extras));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useSaveProfile(user.id);

  // Device-only details load after hydration; fold them in when they change (adjusting state
  // during render rather than in an effect).
  const extrasKey = [
    extras.year,
    extras.branch,
    extras.hideYear,
    extras.hideBranch,
    extras.start,
  ].join('|');
  const [seenExtras, setSeenExtras] = useState(extrasKey);
  if (seenExtras !== extrasKey) {
    setSeenExtras(extrasKey);
    setDraft((d) => ({
      ...d,
      year: d.year || extras.year,
      branch: d.branch || extras.branch,
      hideYear: extras.hideYear,
      hideBranch: extras.hideBranch,
    }));
    if (extras.start) setStart(extras.start);
  }

  function finish() {
    const problems = validateDraft(draft);
    setErrors(problems);
    if (Object.keys(problems).length) {
      document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }
    save.mutate(
      { draft, user, profile },
      {
        onSuccess: () => {
          setStep(2);
          window.location.assign(start === 'idea' ? '/app/ventures/new' : '/app');
        },
      },
    );
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Logo />
        <ol className={styles.steps} aria-label="Progress">
          {STEPS.map((label, i) => (
            <li
              key={label}
              className={cx(styles.step, i <= step && styles.stepDone)}
              aria-current={i === step ? 'step' : undefined}
            >
              {label}
            </li>
          ))}
        </ol>
        <span />
      </header>

      {step === 0 && (
        <main className={styles.start}>
          <h1 className={styles.startTitle}>How are you starting?</h1>
          <p className={styles.muted}>This sets up your first page. You can change it later.</p>
          <div role="radiogroup" aria-label="How are you starting?" className={styles.choices}>
            {STARTS.map((s) => (
              <button
                key={s.value}
                type="button"
                role="radio"
                aria-checked={start === s.value}
                className={cx(styles.choice, start === s.value && styles.chosen)}
                onClick={() => {
                  setStart(s.value);
                }}
              >
                <span className={styles.choiceArt}>
                  <StartArt value={s.value} />
                </span>
                <span className={styles.choiceTitle}>{s.title}</span>
                <span className={styles.choiceBody}>{s.body}</span>
              </button>
            ))}
          </div>
          <Button
            block
            size="lg"
            className={styles.continue}
            onClick={() => {
              setExtras(user.id, { start });
              setStep(1);
              window.scrollTo({ top: 0 });
            }}
          >
            Continue
          </Button>
        </main>
      )}

      {step >= 1 && (
        <main className={styles.make}>
          <div className={styles.formCol}>
            <h1 className={styles.makeTitle}>Make your page</h1>
            <p className={styles.muted}>
              People on your campus read this before they reply. Short answers are fine.
            </p>
            <div className={styles.formBody}>
              <ProfileForm
                draft={draft}
                onChange={setDraft}
                errors={errors}
                allowIntros={extras.allowIntros}
                onAllowIntros={(on) => {
                  setExtras(user.id, { allowIntros: on });
                }}
              />
            </div>
            {save.isError && <Notice tone="error">{describeError(save.error)}</Notice>}
            <div className={styles.footer}>
              <Button
                variant="secondary"
                onClick={() => {
                  setStep(0);
                }}
                disabled={save.isPending}
              >
                Back
              </Button>
              <Button onClick={finish} loading={save.isPending || step === 2} loadingLabel="Saving">
                Finish my page
              </Button>
            </div>
          </div>
          <aside className={styles.previewCol}>
            <ProfilePreview draft={draft} userId={user.id} />
          </aside>
        </main>
      )}
    </div>
  );
}
