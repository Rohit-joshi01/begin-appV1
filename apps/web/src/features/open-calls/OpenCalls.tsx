import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, Plus } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { useApi } from '~/app/providers/ApiProvider';
import { PageHeader } from '~/components/shared/PageHeader';
import { PersonAvatar, PersonCharacter } from '~/components/shared/PersonAvatar';
import md from '~/components/shared/MasterDetail.module.css';
import { Button, ButtonLink } from '~/components/ui/Button';
import { Chip, ChipList } from '~/components/ui/Chip';
import { EmptyState, LoadingRows, Notice, QueryError } from '~/components/ui/Feedback';
import { StageProgress } from '~/components/ui/StageProgress';
import { Character } from '~/components/illustrations/Character';
import { useSessionUser } from '~/hooks/useSessionUser';
import { describeError } from '~/lib/api-error';
import { cx } from '~/lib/cx';
import { personHover } from '~/lib/person-hover';
import { parseHeadline } from '~/lib/profile-format';
import { queries } from '~/lib/queries';
import { qk } from '~/lib/query-keys';
import { useExtras, useUi } from '~/stores/StoresProvider';
import { cameToJoin } from '../today/meet';
import {
  canContribute,
  canManageAsk,
  closeAsk,
  helpWithAsk,
  openAsks,
  stopHelping,
  type Ask,
  type Venture,
} from '../ventures/api';
import { useDeletePost } from '../ventures/useDeletePost';

function hoursText(hours: number | null) {
  if (hours === null) return 'Time not set';
  return `${hours} ${hours === 1 ? 'hour' : 'hours'} a week`;
}

/** Taking an ask, or undoing that. */
interface HelpChange {
  ask: Ask;
  undo: boolean;
}

export function OpenCalls() {
  const api = useApi();
  const me = useSessionUser();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const ventures = useQuery(queries.ventures(api));
  const profile = useQuery(queries.myProfile(api));
  const start = useExtras(me.id).start;
  const joiner = cameToJoin(start, parseHeadline(profile.data?.headline).availability);
  const openPostAsk = useUi((s) => s.openPostAsk);
  const toast = useUi((s) => s.toast);

  const list = ventures.data ?? [];
  const asks = openAsks(list);
  const selectedId = params.get('ask');
  const selected = asks.find((a) => a.id === selectedId) ?? null;
  // Wide screens always show a detail; small screens show it only once one is picked.
  const shown = selected ?? asks[0] ?? null;
  const venture = shown ? list.find((v) => v.id === shown.ventureId) : undefined;

  function select(id: string | null) {
    const next = new URLSearchParams(params);
    if (id) next.set('ask', id);
    else next.delete('ask');
    setParams(next, { replace: true, preventScrollReset: true });
  }

  const help = useMutation({
    mutationFn: ({ ask, undo }: HelpChange) =>
      undo ? stopHelping(api, ask.id, me.id) : helpWithAsk(api, ask.id, me.id),
    onSuccess: async (_, { undo }) => {
      toast(
        undo
          ? 'Undone. You are not on this ask any more.'
          : 'You are on it. Clicked by mistake? Click again to undo.',
      );
      await qc.invalidateQueries({ queryKey: qk.ventures });
    },
    onError: (error) => toast(describeError(error), 'error'),
  });

  const removal = useDeletePost(() => {
    select(null);
  });

  const close = useMutation({
    mutationFn: (ask: Ask) => closeAsk(api, ask.id),
    onSuccess: async () => {
      toast('Ask closed.');
      select(null);
      await qc.invalidateQueries({ queryKey: qk.ventures });
    },
    onError: (error) => toast(describeError(error), 'error'),
  });

  return (
    <div className={cx(md.page, selected ? md.hasSelection : md.noSelection)}>
      <PageHeader
        title="Open calls"
        subtitle="Help someone build. Pick an ask to see everything about it."
        action={
          <Button
            onClick={() => {
              openPostAsk();
            }}
          >
            Post an ask
          </Button>
        }
      />
      {ventures.isPending ? (
        <LoadingRows rows={4} label="Loading open calls" />
      ) : ventures.isError ? (
        <QueryError error={ventures.error} onRetry={() => void ventures.refetch()} />
      ) : asks.length === 0 ? (
        <EmptyState
          title="No open calls yet"
          body={
            list.length === 0
              ? 'Open calls are asks posted on ventures. Start a venture, then post what you need help with. To help another team, look at the ventures on Explore.'
              : 'Your ventures have no open asks. Post one and it shows up here for your team.'
          }
          action={
            list.length === 0 ? (
              <ButtonLink to="/app/ventures/new" icon={<Plus size={18} />}>
                Start a venture
              </ButtonLink>
            ) : (
              <Button
                onClick={() => {
                  openPostAsk();
                }}
              >
                Post an ask
              </Button>
            )
          }
          illustration={<Character hair="bun" prop="megaphone" width={120} height={160} />}
        />
      ) : (
        <div className={md.grid}>
          <ul className={md.list} aria-label="Open calls">
            {asks.map((ask) => (
              <li key={ask.id}>
                <button
                  type="button"
                  className={cx(md.item, shown?.id === ask.id && md.itemSelected)}
                  aria-current={shown?.id === ask.id ? 'true' : undefined}
                  onClick={() => {
                    select(ask.id);
                  }}
                >
                  <PersonAvatar
                    id={ask.createdById ?? ask.id}
                    size={44}
                    hover={Boolean(ask.createdById)}
                  />
                  <span className={md.itemText}>
                    <span className={md.itemTitle}>{ask.title}</span>
                    <span className={md.itemMeta}>{ask.ventureName}</span>
                    <span className={md.itemMeta}>{hoursText(ask.details.hours)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {shown && (
            <AskDetail
              ask={shown}
              venture={venture}
              selfId={me.id}
              joiner={joiner}
              onBack={() => {
                select(null);
              }}
              help={help}
              close={close}
              onDelete={(a) => {
                removal.request({ kind: 'ask', id: a.id, title: a.title });
              }}
            />
          )}
        </div>
      )}
      {removal.dialog}
    </div>
  );
}

function AskDetail({
  ask,
  venture,
  selfId,
  joiner,
  onBack,
  help,
  close,
  onDelete,
}: {
  ask: Ask;
  venture: Venture | undefined;
  selfId: string;
  /** Came to Begin to join a team. */
  joiner: boolean;
  onBack: () => void;
  help: {
    mutate: (change: HelpChange) => void;
    isPending: boolean;
    variables: HelpChange | undefined;
  };
  close: { mutate: (a: Ask) => void; isPending: boolean };
  onDelete: (a: Ask) => void;
}) {
  const helping = ask.assignees.some((a) => a.userId === selfId);
  const canClose = canManageAsk(ask, venture, selfId);
  const contributor = venture ? canContribute(venture, selfId) : false;
  // Taking an ask is for people who came to join a team, and never for your own ask.
  const canAnswer = joiner && ask.createdById !== selfId;
  const owner = venture?.members.find((m) => m.role === 'owner');
  return (
    <article className={md.detail} aria-labelledby="ask-title">
      <Button
        variant="ghost"
        size="sm"
        className={md.back}
        icon={<ArrowLeft size={16} />}
        onClick={onBack}
      >
        All open calls
      </Button>
      <header className={md.detailHead}>
        <PersonCharacter
          id={ask.createdById ?? ask.id}
          skills={ask.details.skills}
          className={md.detailCharacter}
        />
        <div>
          <h2 id="ask-title" className={md.detailTitle}>
            {ask.title}
          </h2>
          <p className={md.detailSub}>{ask.ventureName}</p>
        </div>
      </header>
      <p className={md.lead}>
        {ask.details.description || venture?.text.oneLine || 'No details yet.'}
      </p>
      <dl className={md.facts}>
        <div className={md.fact}>
          <dt>Skills needed</dt>
          <dd>
            {ask.details.skills.length ? (
              <ChipList>
                {ask.details.skills.map((s) => (
                  <Chip key={s}>{s}</Chip>
                ))}
              </ChipList>
            ) : (
              'Anyone who wants to help'
            )}
          </dd>
        </div>
        <div className={md.fact}>
          <dd>
            <StageProgress index={ask.stageIndex} />
          </dd>
        </div>
        <div className={md.fact}>
          <dt>Time each week</dt>
          <dd>
            {ask.details.hours === null
              ? 'Not set'
              : `About ${ask.details.hours} ${ask.details.hours === 1 ? 'hour' : 'hours'}`}
          </dd>
        </div>
        <div className={md.fact}>
          <dt>Kind of role</dt>
          <dd>{ask.details.role || 'Not set'}</dd>
        </div>
        <div className={md.fact}>
          <dt>What you get</dt>
          <dd>{ask.details.gets || 'Not set'}</dd>
        </div>
        {ask.assignees.length > 0 && (
          <div className={md.fact}>
            <dt>Helping</dt>
            <dd>
              <ChipList>
                {ask.assignees.map((a) => (
                  <Chip key={a.userId}>
                    <span {...personHover(a.userId)}>{a.userId === selfId ? 'You' : a.name}</span>
                  </Chip>
                ))}
              </ChipList>
            </dd>
          </div>
        )}
      </dl>
      {canAnswer && !contributor && (
        <Notice tone="info" className={md.notice}>
          You are on the {ask.ventureName} team but not on its page yet. Ask{' '}
          {owner?.name ?? 'the owner'} to add you from the venture&apos;s Team list, then you can
          take this ask.
        </Notice>
      )}
      <div className={md.actions}>
        {/* Whoever is already helping can always undo it. */}
        {contributor && (canAnswer || helping) && (
          <Button
            onClick={() => {
              help.mutate({ ask, undo: helping });
            }}
            icon={helping && <Check />}
            title={helping ? 'Click again to undo' : undefined}
            loading={help.isPending}
            loadingLabel={help.variables?.undo ? 'Undoing' : 'Taking it'}
          >
            {helping ? 'You are helping' : 'I can help'}
          </Button>
        )}
        {canAnswer && (
          <>
            <ButtonLink variant="secondary" to={`/app/ventures?v=${ask.ventureId}`}>
              See the venture
            </ButtonLink>
            <ButtonLink variant="ghost" to={`/app/messages?thread=${ask.id}`}>
              Talk about it
            </ButtonLink>
          </>
        )}
        {canClose && (
          <Button
            variant="link"
            onClick={() => {
              close.mutate(ask);
            }}
            loading={close.isPending}
            loadingLabel="Closing"
          >
            Close this ask
          </Button>
        )}
        {canClose && (
          <Button
            variant="link"
            onClick={() => {
              onDelete(ask);
            }}
          >
            Delete this ask
          </Button>
        )}
      </div>
    </article>
  );
}
