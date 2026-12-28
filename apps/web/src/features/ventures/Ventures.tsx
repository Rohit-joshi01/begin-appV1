import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Copy, Plus, Trash2 } from 'lucide-react';
import { useState, type SubmitEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useApi } from '~/app/providers/ApiProvider';
import { Character } from '~/components/illustrations/Character';
import md from '~/components/shared/MasterDetail.module.css';
import { PageHeader } from '~/components/shared/PageHeader';
import { PersonAvatar, PersonCharacter } from '~/components/shared/PersonAvatar';
import { Button, ButtonLink } from '~/components/ui/Button';
import { EmptyState, LoadingRows, Notice, QueryError } from '~/components/ui/Feedback';
import { TextField } from '~/components/ui/Field';
import { ReadMore } from '~/components/ui/ReadMore';
import { Segmented } from '~/components/ui/Segmented';
import { StageProgress } from '~/components/ui/StageProgress';
import { Toggle } from '~/components/ui/Toggle';
import { useSessionUser } from '~/hooks/useSessionUser';
import { describeError } from '~/lib/api-error';
import { cx } from '~/lib/cx';
import { queries } from '~/lib/queries';
import { qk } from '~/lib/query-keys';
import { STAGES } from '~/lib/venture-format';
import { useUi } from '~/stores/StoresProvider';
import { addToPage, inviteToVenture, isOpen, setPublic, setStage, type Venture } from './api';
import { Explore } from './Explore';
import { EXPLORE_SHARES } from './public-ventures';
import story from './story.module.css';
import { useDeletePost } from './useDeletePost';
import styles from './Ventures.module.css';

function openCount(v: Venture) {
  const n = v.asks.filter(isOpen).length;
  return n === 1 ? '1 open call' : `${n} open calls`;
}

export function Ventures() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'explore' ? 'explore' : 'yours';
  return (
    <div className={md.page}>
      <PageHeader
        title="Ventures"
        subtitle={
          tab === 'explore'
            ? 'What other teams on Begin are building.'
            : 'What you and your teams are working on.'
        }
        action={
          <ButtonLink to="/app/ventures/new" icon={<Plus size={18} />}>
            Start a venture
          </ButtonLink>
        }
      />
      <Segmented
        label="Which ventures"
        hideLabel
        className={styles.tabs}
        value={tab}
        onChange={(next) => {
          setParams(next === 'explore' ? { tab: next } : {}, { preventScrollReset: true });
        }}
        options={[
          { value: 'yours', label: 'Your ventures' },
          { value: 'explore', label: 'Explore' },
        ]}
      />
      {tab === 'explore' ? <Explore /> : <YourVentures />}
    </div>
  );
}

function YourVentures() {
  const api = useApi();
  const [params, setParams] = useSearchParams();
  const ventures = useQuery(queries.ventures(api));
  const list = ventures.data ?? [];
  const selectedId = params.get('v');
  const selected = list.find((v) => v.id === selectedId) ?? null;
  const shown = selected ?? list[0] ?? null;

  function select(id: string | null) {
    const next = new URLSearchParams(params);
    if (id) next.set('v', id);
    else next.delete('v');
    setParams(next, { replace: true, preventScrollReset: true });
  }

  return (
    <div className={selected ? md.hasSelection : md.noSelection}>
      {ventures.isPending ? (
        <LoadingRows rows={3} label="Loading ventures" />
      ) : ventures.isError ? (
        <QueryError error={ventures.error} onRetry={() => void ventures.refetch()} />
      ) : list.length === 0 ? (
        <EmptyState
          title="No ventures yet"
          body={
            <>
              Start one and it gets a page with its stage, the problem, your idea and open calls.
              Ventures you are invited to show up here once you accept. Or{' '}
              <Link to="/app/ventures?tab=explore">see what others are building</Link>.
            </>
          }
          action={<ButtonLink to="/app/ventures/new">Start a venture</ButtonLink>}
          illustration={<Character hair="ponytail" prop="clipboard" width={120} height={160} />}
        />
      ) : (
        <div className={md.grid}>
          <ul className={md.list} aria-label="Ventures">
            {list.map((v) => (
              <li key={v.id}>
                <button
                  type="button"
                  className={cx(md.item, shown?.id === v.id && md.itemSelected)}
                  aria-current={shown?.id === v.id ? 'true' : undefined}
                  onClick={() => {
                    select(v.id);
                  }}
                >
                  <PersonAvatar id={v.createdById ?? v.id} size={44} />
                  <span className={md.itemText}>
                    <span className={md.itemTitle}>{v.name}</span>
                    <span className={md.itemMeta}>{STAGES[v.stageIndex]}</span>
                    <span className={md.itemMeta}>
                      {openCount(v)}
                      {v.isPublic && ' · On Explore'}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {shown && (
            <VentureDetail
              key={shown.id}
              venture={shown}
              onBack={() => {
                select(null);
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}

function VentureDetail({ venture, onBack }: { venture: Venture; onBack: () => void }) {
  const api = useApi();
  const me = useSessionUser();
  const qc = useQueryClient();
  const toast = useUi((s) => s.toast);
  const openPostAsk = useUi((s) => s.openPostAsk);
  const canManage = venture.role === 'owner' || venture.role === 'admin';
  const asks = venture.asks.filter(isOpen);
  const removal = useDeletePost(onBack);

  const addMember = useMutation({
    mutationFn: (userId: string) => addToPage(api, venture, userId),
    onSuccess: async () => {
      toast('Added to the page. They can take asks and join conversations now.');
      await qc.invalidateQueries({ queryKey: qk.ventures });
    },
    onError: (error) => toast(describeError(error), 'error'),
  });

  const stage = useMutation({
    mutationFn: (index: number) => setStage(api, venture, index),
    onSuccess: async (_, index) => {
      toast(`${venture.name} is now at ${STAGES[index]}.`);
      await Promise.all([
        qc.invalidateQueries({ queryKey: qk.ventures }),
        qc.invalidateQueries({ queryKey: qk.publicVenturesAll }),
      ]);
    },
    onError: (error) => toast(describeError(error), 'error'),
  });

  const visibility = useMutation({
    mutationFn: (isPublic: boolean) => setPublic(api, venture, isPublic),
    onSuccess: async (_, isPublic) => {
      toast(
        isPublic
          ? `${venture.name} is on Explore now.`
          : `${venture.name} is off Explore. Only your team can see it.`,
      );
      await Promise.all([
        qc.invalidateQueries({ queryKey: qk.ventures }),
        qc.invalidateQueries({ queryKey: qk.publicVenturesAll }),
      ]);
    },
    onError: (error) => toast(describeError(error), 'error'),
  });

  return (
    <article className={md.detail} aria-labelledby="venture-title">
      <Button
        variant="ghost"
        size="sm"
        className={md.back}
        icon={<ArrowLeft size={16} />}
        onClick={onBack}
      >
        All ventures
      </Button>
      <header className={md.detailHead}>
        <PersonCharacter id={venture.createdById ?? venture.id} className={md.detailCharacter} />
        <div>
          <h2 id="venture-title" className={md.detailTitle}>
            {venture.name}
          </h2>
          <p className={md.detailSub}>{venture.text.topics.join(', ') || 'No topics yet'}</p>
        </div>
      </header>
      <p className={md.lead}>{venture.text.oneLine || 'No one-line description yet.'}</p>

      <div className={cx(styles.block, styles.first)}>
        <StageProgress index={venture.stageIndex} label="How far it is" />
        {canManage && (
          <div className={styles.stageControl}>
            <Segmented
              label="Move the venture to"
              size="sm"
              value={String(venture.stageIndex)}
              onChange={(v) => {
                stage.mutate(Number(v));
              }}
              options={STAGES.map((s, i) => ({ value: String(i), label: s }))}
            />
            {stage.isPending && <span className={styles.muted}>Saving…</span>}
          </div>
        )}
      </div>

      <dl className={md.facts}>
        <div className={cx(md.fact, story.problem)}>
          <dt>The problem</dt>
          <dd>
            <ReadMore text={venture.text.problem || 'Not written yet.'} about="the problem" />
          </dd>
        </div>
        <div className={cx(md.fact, story.idea)}>
          <dt>The idea</dt>
          <dd>
            <ReadMore text={venture.text.idea || 'Not written yet.'} about="the idea" />
          </dd>
        </div>
      </dl>

      <section className={styles.block} aria-labelledby="calls">
        <div className={styles.blockHead}>
          <h3 id="calls" className={md.factLabel}>
            Open calls
          </h3>
          <Button
            size="sm"
            variant="secondary"
            icon={<Plus size={16} />}
            onClick={() => {
              openPostAsk({ ventureId: venture.id });
            }}
          >
            Post an ask
          </Button>
        </div>
        {asks.length === 0 ? (
          <p className={styles.muted}>No open calls. Post one when you need a hand.</p>
        ) : (
          <ul className={styles.calls}>
            {asks.map((a) => (
              <li key={a.id}>
                <Link to={`/app/open-calls?ask=${a.id}`}>
                  {a.title}
                  {a.details.hours !== null &&
                    `, ${a.details.hours} ${a.details.hours === 1 ? 'hour' : 'hours'} a week`}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={styles.block} aria-labelledby="team">
        <h3 id="team" className={md.factLabel}>
          Team
        </h3>
        <ul className={styles.team}>
          {venture.members.map((m) => {
            const onPage = m.role !== 'member' || venture.pageMemberIds.includes(m.userId);
            return (
              <li key={m.userId}>
                <PersonAvatar id={m.userId} size={36} />
                <span>
                  <strong>{m.userId === me.id ? `${m.name} (you)` : m.name}</strong>
                  <span className={styles.muted}>
                    {m.role}
                    {!onPage && ' · not on the page yet'}
                  </span>
                </span>
                {!onPage && canManage && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      addMember.mutate(m.userId);
                    }}
                    loading={addMember.isPending && addMember.variables === m.userId}
                    loadingLabel="Adding"
                  >
                    Add to the page
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
        {canManage && <InviteForm venture={venture} />}
      </section>

      <section className={styles.block} aria-labelledby="who-sees">
        <h3 id="who-sees" className={md.factLabel}>
          Who can see it
        </h3>
        {canManage ? (
          <Toggle
            label="Show on Explore"
            description={EXPLORE_SHARES}
            checked={venture.isPublic}
            disabled={visibility.isPending}
            onChange={(on) => {
              visibility.mutate(on);
            }}
          />
        ) : (
          <p className={styles.muted}>
            {venture.isPublic
              ? 'It is on Explore, so everyone on Begin can see its page.'
              : 'Only your team. An owner or admin can put it on Explore.'}
          </p>
        )}
      </section>

      {venture.role === 'owner' && (
        <section className={styles.block} aria-labelledby="delete-venture">
          <h3 id="delete-venture" className={md.factLabel}>
            Delete the venture
          </h3>
          <p className={styles.muted}>
            Removes its page, asks and team for everyone. You can’t undo this.
          </p>
          <div>
            <Button
              variant="secondary"
              size="sm"
              icon={<Trash2 size={16} />}
              onClick={() => {
                removal.request({ kind: 'venture', id: venture.id, name: venture.name });
              }}
            >
              Delete venture
            </Button>
          </div>
        </section>
      )}
      {removal.dialog}
    </article>
  );
}

function InviteForm({ venture }: { venture: Venture }) {
  const api = useApi();
  const qc = useQueryClient();
  const toast = useUi((s) => s.toast);
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState<{ email: string; token: string } | null>(null);

  const invite = useMutation({
    mutationFn: () => inviteToVenture(api, venture.id, email.trim()),
    onSuccess: async (token) => {
      setSent({ email: email.trim(), token });
      setEmail('');
      await qc.invalidateQueries({ queryKey: qk.sentInvitations });
    },
  });

  function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (email.trim()) invite.mutate();
  }

  async function copy(token: string) {
    try {
      await navigator.clipboard.writeText(token);
      toast('Invite code copied.');
    } catch {
      toast('Could not copy. Select the code and copy it.', 'error');
    }
  }

  return (
    <div className={styles.invite}>
      <form className={styles.inviteForm} onSubmit={submit}>
        <TextField
          label="Invite someone to the team"
          type="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
          }}
          placeholder="their college email"
          autoComplete="off"
          error={invite.isError ? describeError(invite.error) : undefined}
        />
        <Button
          type="submit"
          variant="secondary"
          disabled={!email.trim()}
          loading={invite.isPending}
          loadingLabel="Inviting"
        >
          Invite
        </Button>
      </form>
      {sent && (
        <Notice tone="info">
          <span>
            Invite made for <strong>{sent.email}</strong>. If they are on Begin they will see it in
            Requests. Share this code with them; it is shown only once:
          </span>
          <span className={styles.token}>
            <code>{sent.token}</code>
            <Button
              size="sm"
              variant="ghost"
              icon={<Copy size={14} />}
              onClick={() => void copy(sent.token)}
            >
              Copy
            </Button>
          </span>
        </Notice>
      )}
    </div>
  );
}
