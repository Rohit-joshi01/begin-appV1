import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useBlocker } from 'react-router';
import { useApi } from '~/app/providers/ApiProvider';
import { PageHeader } from '~/components/shared/PageHeader';
import { Button, ButtonLink } from '~/components/ui/Button';
import { LoadingRows, Notice, QueryError } from '~/components/ui/Feedback';
import { useSessionUser } from '~/hooks/useSessionUser';
import { describeError } from '~/lib/api-error';
import { queries } from '~/lib/queries';
import { useExtras, useLocal, useUi } from '~/stores/StoresProvider';
import type { Profile } from '~/types/api';
import { completeness, draftFromProfile, type ProfileDraft } from '../profile/api';
import { ProfileForm } from '../profile/ProfileForm';
import { ProfilePreview } from '../profile/ProfilePreview';
import { validateDraft } from '../profile/schema';
import { useSaveProfile } from '../profile/useSaveProfile';
import styles from './MyPage.module.css';

function Ring({ percent }: { percent: number }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  return (
    <svg
      viewBox="0 0 76 76"
      width="76"
      height="76"
      className={styles.ring}
      role="img"
      aria-label={`${percent}% complete`}
    >
      <circle cx="38" cy="38" r={r} fill="none" stroke="var(--color-line)" strokeWidth="6" />
      <circle
        cx="38"
        cy="38"
        r={r}
        fill="none"
        stroke="var(--color-coral)"
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={`${(percent / 100) * c} ${c}`}
        transform="rotate(-90 38 38)"
      />
      <text x="38" y="43" textAnchor="middle" className={styles.ringText}>
        {percent}%
      </text>
    </svg>
  );
}

export function MyPage() {
  const api = useApi();
  const profile = useQuery(queries.myProfile(api));
  if (profile.isPending) return <LoadingRows rows={4} label="Loading your page" />;
  if (profile.isError)
    return <QueryError error={profile.error} onRetry={() => void profile.refetch()} />;
  return <Editor profile={profile.data} />;
}

function Editor({ profile }: { profile: Profile | null }) {
  const user = useSessionUser();
  const extras = useExtras(user.id);
  const setExtras = useLocal((s) => s.setExtras);
  const toast = useUi((s) => s.toast);
  const save = useSaveProfile(user.id);
  const [saved, setSaved] = useState<ProfileDraft>(() => draftFromProfile(user, profile, extras));
  const [draft, setDraft] = useState<ProfileDraft>(saved);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Device-only details (hidden year/branch) arrive after hydration: fold them in when they
  // change, adjusting state during render rather than in an effect.
  const extrasKey = [extras.year, extras.branch, extras.hideYear, extras.hideBranch].join('|');
  const [seenExtras, setSeenExtras] = useState(extrasKey);
  if (seenExtras !== extrasKey) {
    const merge = (d: ProfileDraft) => ({
      ...d,
      year: d.year || extras.year,
      branch: d.branch || extras.branch,
      hideYear: extras.hideYear,
      hideBranch: extras.hideBranch,
    });
    setSeenExtras(extrasKey);
    setSaved(merge);
    setDraft(merge);
  }

  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && !save.isPending && currentLocation.pathname !== nextLocation.pathname,
  );
  const { percent, next } = completeness(draft);

  function submit() {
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
          setSaved(draft);
          toast('Your page is saved.');
        },
      },
    );
  }

  return (
    <div className={styles.page}>
      <PageHeader
        title="My page"
        subtitle="This is what people see before they reply."
        action={
          <ButtonLink variant="secondary" to="/app/settings">
            Settings
          </ButtonLink>
        }
      />
      <div className={styles.grid}>
        <div className={styles.formCol}>
          <ProfileForm
            layout="cards"
            draft={draft}
            onChange={setDraft}
            errors={errors}
            allowIntros={extras.allowIntros}
            onAllowIntros={(on) => {
              setExtras(user.id, { allowIntros: on });
            }}
          />
          {save.isError && <Notice tone="error">{describeError(save.error)}</Notice>}
          <div className={styles.bar}>
            <span className={styles.muted} aria-live="polite">
              {save.isPending
                ? 'Saving…'
                : dirty
                  ? 'You have changes that are not saved.'
                  : 'Everything is saved.'}
            </span>
            {dirty && (
              <Button
                variant="secondary"
                onClick={() => {
                  setDraft(saved);
                }}
                disabled={save.isPending}
              >
                Undo
              </Button>
            )}
            <Button
              onClick={submit}
              disabled={!dirty}
              loading={save.isPending}
              loadingLabel="Saving"
            >
              Save my page
            </Button>
          </div>
        </div>
        <aside className={styles.side}>
          <div className={styles.sideCard}>
            <div className={styles.progress}>
              <Ring percent={percent} />
              <div>
                <p className={styles.progressTitle}>
                  {percent === 100 ? 'Your page is complete' : 'Your page is taking shape'}
                </p>
                <p className={styles.muted}>
                  {next[0] ?? 'Nice. People can see everything they need.'}
                </p>
              </div>
            </div>
            <ProfilePreview draft={draft} userId={user.id} caption={false} />
          </div>
          {next.length > 0 && (
            <div className={styles.sideCard}>
              <p className={styles.nextTitle}>Next steps</p>
              <ul className={styles.next}>
                {next.slice(0, 4).map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
      {blocker.state === 'blocked' && (
        <div className={styles.leave} role="alertdialog" aria-labelledby="leave-title">
          <p id="leave-title">You have changes that are not saved. Leave anyway?</p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              blocker.reset();
            }}
          >
            Stay
          </Button>
          <Button
            size="sm"
            onClick={() => {
              blocker.proceed();
            }}
          >
            Leave
          </Button>
        </div>
      )}
    </div>
  );
}
