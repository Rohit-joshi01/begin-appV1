import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type KeyboardEvent, type SubmitEvent } from 'react';
import { useNavigate } from 'react-router';
import { useApi } from '~/app/providers/ApiProvider';
import { Button, ButtonLink } from '~/components/ui/Button';
import { Dialog } from '~/components/ui/Dialog';
import { Notice } from '~/components/ui/Feedback';
import { SelectField, TextAreaField, TextField } from '~/components/ui/Field';
import { Segmented } from '~/components/ui/Segmented';
import { TagInput } from '~/components/ui/TagInput';
import { describeError } from '~/lib/api-error';
import { readHours, ROLE_KINDS } from '~/lib/ask-format';
import { queries } from '~/lib/queries';
import { qk } from '~/lib/query-keys';
import { useUi } from '~/stores/StoresProvider';
import { createAsk } from '../ventures/api';
import styles from './PostAskDialog.module.css';

/** "Post an ask": creates an open call (a task) on one of the caller's ventures. */
export function PostAskDialog() {
  const state = useUi((s) => s.postAsk);
  return state ? <PostAskForm init={state} /> : null;
}

function PostAskForm({ init }: { init: { title: string; ventureId?: string | undefined } }) {
  const api = useApi();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const close = useUi((s) => s.closePostAsk);
  const toast = useUi((s) => s.toast);
  const ventures = useQuery({ ...queries.ventures(api), enabled: true });

  const [ventureId, setVentureId] = useState(init.ventureId ?? '');
  const [title, setTitle] = useState(init.title);
  const [description, setDescription] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [hours, setHours] = useState('');
  const [role, setRole] = useState<string>('teammate');
  const [gets, setGets] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [hoursError, setHoursError] = useState<string>();

  const list = ventures.data ?? [];
  const selected = list.find((v) => v.id === ventureId) ?? list[0];

  const mutation = useMutation({
    mutationFn: () => {
      if (!selected) throw new Error('No venture');
      return createAsk(api, selected, {
        title,
        description,
        skills,
        hours: readHours(hours) ?? null,
        role,
        gets,
      });
    },
    onSuccess: async (askId) => {
      await qc.invalidateQueries({ queryKey: qk.ventures });
      close();
      toast('Your ask is up. Your team can see it now.');
      void navigate(`/app/open-calls?ask=${askId}`);
    },
    onError: (e) => {
      setError(describeError(e));
    },
  });

  function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!title.trim()) {
      setError('Say what you need help with.');
      return;
    }
    if (readHours(hours) === undefined) {
      setError(null);
      setHoursError('Write whole hours from 1 to 60, like 3.');
      return;
    }
    setError(null);
    mutation.mutate();
  }

  /** Browsers submit a form on Enter in a one-line field; an ask is only posted by its button. */
  function keepEnterFromPosting(e: KeyboardEvent<HTMLFormElement>) {
    if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.preventDefault();
  }

  const noVentures = ventures.isSuccess && list.length === 0;

  return (
    <Dialog open onClose={close} title="Post an ask" className={styles.dialog}>
      {ventures.isPending && <p className={styles.muted}>Loading your ventures…</p>}
      {noVentures && (
        <div className={styles.empty}>
          <Notice>
            An ask belongs to a venture page, so people can see what it is for. Start one first — it
            takes a minute.
          </Notice>
          <ButtonLink to="/app/ventures/new" onClick={close}>
            Start a venture
          </ButtonLink>
        </div>
      )}
      {list.length > 0 && (
        <form className={styles.form} onSubmit={submit} onKeyDown={keepEnterFromPosting} noValidate>
          <SelectField
            label="For which venture"
            value={selected?.id ?? ''}
            onChange={(e) => {
              setVentureId(e.target.value);
            }}
            options={list.map((v) => ({ value: v.id, label: v.name }))}
          />
          <TextField
            label="What do you need help with?"
            data-autofocus
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
            }}
            maxLength={200}
            placeholder="Design the booking screen"
            required
          />
          <TextAreaField
            label="A few more words"
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
            }}
            maxLength={1500}
            rows={3}
            placeholder="What it is, and what a good first week looks like."
            className={styles.short}
          />
          <TagInput
            label="Skills needed"
            value={skills}
            onChange={setSkills}
            placeholder="Add a skill and press enter"
            max={8}
          />
          <div className={styles.row}>
            <TextField
              label="Time each week"
              inputMode="numeric"
              value={hours}
              onChange={(e) => {
                setHours(e.target.value);
                setHoursError(undefined);
              }}
              error={hoursError}
              maxLength={20}
              placeholder="3 hrs"
            />
            <TextField
              label="What they get"
              value={gets}
              onChange={(e) => {
                setGets(e.target.value);
              }}
              maxLength={120}
              placeholder="Shared credit on the page"
            />
          </div>
          <Segmented
            label="Kind of role"
            options={ROLE_KINDS.map((r) => ({ value: r, label: r }))}
            value={role}
            onChange={setRole}
            size="sm"
          />
          {error && <Notice tone="error">{error}</Notice>}
          <div className={styles.actions}>
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="coral"
              loading={mutation.isPending}
              loadingLabel="Posting"
            >
              Post the ask
            </Button>
          </div>
        </form>
      )}
      {ventures.isError && <Notice tone="error">{describeError(ventures.error)}</Notice>}
    </Dialog>
  );
}
