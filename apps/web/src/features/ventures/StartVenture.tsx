import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type SubmitEvent } from 'react';
import { useNavigate } from 'react-router';
import { useApi } from '~/app/providers/ApiProvider';
import { Character } from '~/components/illustrations/Character';
import { PageHeader } from '~/components/shared/PageHeader';
import { Button, ButtonLink } from '~/components/ui/Button';
import { Chip } from '~/components/ui/Chip';
import { Notice } from '~/components/ui/Feedback';
import { TextAreaField, TextField } from '~/components/ui/Field';
import { ReadMore } from '~/components/ui/ReadMore';
import { Segmented } from '~/components/ui/Segmented';
import { StageTrack } from '~/components/ui/StageProgress';
import { TagInput } from '~/components/ui/TagInput';
import { Toggle } from '~/components/ui/Toggle';
import { describeError } from '~/lib/api-error';
import { cx } from '~/lib/cx';
import { qk } from '~/lib/query-keys';
import { fieldErrors } from '~/lib/validation';
import { STAGES } from '~/lib/venture-format';
import { useUi } from '~/stores/StoresProvider';
import { createVenture, type VentureDraft } from './api';
import { EXPLORE_SHARES } from './public-ventures';
import { STORY_MAX, ventureDraftSchema } from './schema';
import story from './story.module.css';
import styles from './StartVenture.module.css';

const EMPTY: VentureDraft = {
  name: '',
  oneLine: '',
  problem: '',
  idea: '',
  topics: [],
  stageIndex: 0,
  isPublic: false,
};

export function StartVenture() {
  const api = useApi();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const toast = useUi((s) => s.toast);
  const [draft, setDraft] = useState<VentureDraft>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function set<K extends keyof VentureDraft>(key: K, value: VentureDraft[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: '' }));
  }

  const create = useMutation({
    mutationFn: () => createVenture(api, draft),
    onSuccess: async (id) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: qk.ventures }),
        qc.invalidateQueries({ queryKey: qk.publicVenturesAll }),
      ]);
      toast(`${draft.name.trim()} has a page now.`);
      await navigate(`/app/ventures?v=${id}`);
    },
  });

  const ready = draft.name.trim().length > 0 && draft.oneLine.trim().length > 0;

  function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const { errors: found } = fieldErrors(ventureDraftSchema, draft);
    setErrors(found);
    if (Object.keys(found).length === 0) create.mutate();
  }

  return (
    <div className={styles.page}>
      <PageHeader
        title="Start a venture"
        subtitle="Fill in the left, watch your page appear on the right."
      />
      <div className={styles.grid}>
        <form className={styles.form} onSubmit={submit} noValidate>
          <section className={styles.card} aria-labelledby="basics">
            <div className={styles.cardHead}>
              <h2 id="basics">The basics</h2>
              <span className={styles.muted}>What people see first</span>
            </div>
            <div className={styles.two}>
              <TextField
                label="Name"
                value={draft.name}
                onChange={(e) => {
                  set('name', e.target.value);
                }}
                placeholder="Tank watch"
                maxLength={100}
                error={errors.name}
              />
              <TagInput
                label="Topics"
                value={draft.topics}
                onChange={(v) => {
                  set('topics', v);
                }}
                placeholder="hostel, water, hardware"
                max={8}
                error={errors.topics}
              />
            </div>
            <TextField
              label="One line about it"
              value={draft.oneLine}
              onChange={(e) => {
                set('oneLine', e.target.value);
              }}
              placeholder="A sensor that tells the hostel when the tank is low"
              maxLength={200}
              showCount
              error={errors.oneLine}
            />
          </section>
          <div className={styles.two}>
            <section className={styles.card} aria-labelledby="problem">
              <h2 id="problem">The problem</h2>
              <TextAreaField
                label="Who has it, and why does it hurt?"
                value={draft.problem}
                onChange={(e) => {
                  set('problem', e.target.value);
                }}
                rows={6}
                maxLength={STORY_MAX}
                showCount
                error={errors.problem}
              />
            </section>
            <section className={styles.card} aria-labelledby="idea">
              <h2 id="idea">Your idea</h2>
              <TextAreaField
                label="What will you build to fix it?"
                value={draft.idea}
                onChange={(e) => {
                  set('idea', e.target.value);
                }}
                rows={6}
                maxLength={STORY_MAX}
                showCount
                error={errors.idea}
              />
            </section>
          </div>
          <section className={styles.card} aria-labelledby="stage">
            <div className={styles.cardHead}>
              <h2 id="stage">How far it is</h2>
              <span className={styles.muted}>You can change this later</span>
            </div>
            <Segmented
              label="Stage"
              value={String(draft.stageIndex)}
              onChange={(v) => {
                set('stageIndex', Number(v));
              }}
              options={STAGES.map((s, i) => ({ value: String(i), label: s }))}
            />
          </section>
          <section className={styles.card} aria-labelledby="who-sees">
            <div className={styles.cardHead}>
              <h2 id="who-sees">Who can see it</h2>
              <span className={styles.muted}>You can change this later</span>
            </div>
            <Toggle
              label="Show on Explore"
              description={`Off: only your team. On: ${EXPLORE_SHARES.charAt(0).toLowerCase()}${EXPLORE_SHARES.slice(1)}`}
              checked={draft.isPublic ?? false}
              onChange={(on) => {
                set('isPublic', on);
              }}
            />
          </section>
          {create.isError && <Notice tone="error">{describeError(create.error)}</Notice>}
          <div className={styles.bar}>
            <span className={styles.muted} aria-live="polite">
              {ready
                ? 'Ready. You can add open calls once the page exists.'
                : 'Add a name and one line to continue.'}
            </span>
            <ButtonLink variant="secondary" to="/app/ventures">
              Cancel
            </ButtonLink>
            <Button
              type="submit"
              disabled={!ready}
              loading={create.isPending}
              loadingLabel="Creating the page"
            >
              Create the page
            </Button>
          </div>
        </form>
        <aside className={styles.preview} aria-label="Preview">
          <p className={styles.kicker}>
            Your venture page, as {draft.isPublic ? 'the campus' : 'your team'} sees it
          </p>
          <div className={styles.art}>
            <Character hair="ponytail" prop="clipboard" className={styles.artCharacter} />
          </div>
          <h2 className={styles.previewName} data-empty={!draft.name.trim() || undefined}>
            {draft.name.trim() || 'Your venture'}
          </h2>
          <p className={styles.previewLine}>
            {draft.oneLine.trim() || 'Your one line appears here'}
          </p>
          <div className={styles.previewChips}>
            <Chip tone="ink">{STAGES[draft.stageIndex]}</Chip>
            {draft.topics.map((t) => (
              <Chip key={t}>{t}</Chip>
            ))}
          </div>
          <StageTrack index={draft.stageIndex} />
          <div className={cx(styles.previewBlock, story.problem)}>
            <h3>The problem</h3>
            <ReadMore
              text={draft.problem.trim() || 'Tell people what is wrong'}
              about="the problem"
            />
          </div>
          {draft.idea.trim() && (
            <div className={cx(styles.previewBlock, story.idea)}>
              <h3>The idea</h3>
              <ReadMore text={draft.idea.trim()} about="the idea" />
            </div>
          )}
          <div className={styles.previewBlock}>
            <h3>Open calls</h3>
            <p>Add them after you create the page</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
