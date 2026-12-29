import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { ArrowLeft, MessageSquare, Search as SearchIcon } from 'lucide-react';
import type { SubmitEvent } from 'react';
import { useSearchParams } from 'react-router';
import { useApi } from '~/app/providers/ApiProvider';
import md from '~/components/shared/MasterDetail.module.css';
import { PersonAvatar, PersonCharacter } from '~/components/shared/PersonAvatar';
import { Button, ButtonLink } from '~/components/ui/Button';
import { Chip, ChipList } from '~/components/ui/Chip';
import { EmptyState, LoadingRows, Notice, QueryError } from '~/components/ui/Feedback';
import { FieldShell, fieldStyles } from '~/components/ui/Field';
import { StageProgress } from '~/components/ui/StageProgress';
import { SuggestInput } from '~/components/ui/SuggestInput';
import { useSessionUser } from '~/hooks/useSessionUser';
import { ApiError } from '~/lib/api-error';
import { firstName } from '~/lib/character';
import { cx } from '~/lib/cx';
import { personHover } from '~/lib/person-hover';
import { queries } from '~/lib/queries';
import { STAGES } from '~/lib/venture-format';
import { useUi } from '~/stores/StoresProvider';
import { useSuggestions } from '../search/useSuggestions';
import { exploreSearch, type PublicOpenCall, type PublicVenture } from './public-ventures';
import styles from './Ventures.module.css';

function openCalls(n: number) {
  return n === 1 ? '1 open call' : `${n} open calls`;
}

function callMeta({ details }: PublicOpenCall) {
  const hours =
    details.hours === null
      ? null
      : `${details.hours} ${details.hours === 1 ? 'hour' : 'hours'} a week`;
  return [details.role, hours].filter(Boolean).join(' · ');
}

/** Ventures other teams chose to show: a searchable list with a read-only page for each. */
export function Explore() {
  const api = useApi();
  const [params, setParams] = useSearchParams();
  const { start, suggest } = useSuggestions('ventures');
  const q = exploreSearch(params);
  const selectedId = params.get('v');
  const found = useInfiniteQuery(queries.publicVentures(api, q));
  const list = found.data?.pages.flatMap((p) => p.items) ?? [];
  const shownId = selectedId ?? list[0]?.id ?? null;

  function update(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next, { replace: true, preventScrollReset: true });
  }

  function search(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = new FormData(e.currentTarget).get('q');
    update({ q: typeof value === 'string' ? value.trim() : null, v: null });
  }

  return (
    <div className={selectedId ? md.hasSelection : md.noSelection}>
      <form role="search" className={styles.search} onSubmit={search}>
        <FieldShell id="explore-search" label="Search ventures">
          <SuggestInput
            key={q}
            id="explore-search"
            name="q"
            suggest={suggest}
            onFocus={start}
            className={fieldStyles.control}
            defaultValue={q}
            maxLength={100}
            placeholder="A name, a problem or a topic"
          />
        </FieldShell>
        <Button type="submit" variant="secondary" icon={<SearchIcon size={16} />}>
          Search
        </Button>
      </form>
      {found.isPending ? (
        <LoadingRows rows={3} label="Loading ventures" />
      ) : found.isError && list.length === 0 ? (
        <QueryError error={found.error} onRetry={() => void found.refetch()} />
      ) : list.length === 0 && !selectedId ? (
        q ? (
          <EmptyState
            title="No ventures match"
            body={`Nothing on Explore matches “${q}”.`}
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  update({ q: null });
                }}
              >
                Show all ventures
              </Button>
            }
          />
        ) : (
          <EmptyState
            title="Nothing on Explore yet"
            body="Teams choose whether their venture shows up here. Be the first: open one of yours and turn on “Show on Explore”."
            action={<ButtonLink to="/app/ventures">Go to your ventures</ButtonLink>}
          />
        )
      ) : (
        <div className={md.grid}>
          <div className={md.list}>
            <ul className={md.list} aria-label="Ventures on Explore">
              {list.map((v) => (
                <li key={v.id}>
                  <ExploreItem
                    venture={v}
                    selected={shownId === v.id}
                    onSelect={() => {
                      update({ v: v.id });
                    }}
                  />
                </li>
              ))}
            </ul>
            {found.isFetchNextPageError && <QueryError error={found.error} />}
            {found.hasNextPage && (
              <Button
                variant="secondary"
                onClick={() => void found.fetchNextPage()}
                loading={found.isFetchingNextPage}
                loadingLabel="Loading…"
              >
                Show more ventures
              </Button>
            )}
          </div>
          {shownId && (
            <ExploreDetail
              key={shownId}
              id={shownId}
              onBack={() => {
                update({ v: null });
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}

function ExploreItem({
  venture: v,
  selected,
  onSelect,
}: {
  venture: PublicVenture;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      className={cx(md.item, selected && md.itemSelected)}
      aria-current={selected ? 'true' : undefined}
      onClick={onSelect}
    >
      <PersonAvatar id={v.leads[0]?.userId ?? v.id} size={44} hover={v.leads.length > 0} />
      <span className={md.itemText}>
        <span className={md.itemTitle}>{v.name}</span>
        {v.text.oneLine && <span className={md.itemMeta}>{v.text.oneLine}</span>}
        <span className={md.itemMeta}>
          {STAGES[v.stageIndex]} · {openCalls(v.openCallCount)}
          {v.workspaceId && ' · Your team'}
        </span>
      </span>
    </button>
  );
}

function ExploreDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const api = useApi();
  const me = useSessionUser();
  const openPerson = useUi((s) => s.openPerson);
  const detail = useQuery(queries.publicVenture(api, id));
  const venture = detail.data;

  const back = (
    <Button
      variant="ghost"
      size="sm"
      className={md.back}
      icon={<ArrowLeft size={16} />}
      onClick={onBack}
    >
      All ventures
    </Button>
  );

  if (!venture) {
    // A malformed id in a shared link is a 400: to the reader that is the same missing page.
    const gone =
      detail.error instanceof ApiError &&
      (detail.error.isNotFound || detail.error.code === 'VALIDATION_ERROR');
    return (
      <article className={md.detail} aria-label="Venture">
        {back}
        {detail.isPending ? (
          <LoadingRows rows={3} label="Loading the venture" />
        ) : gone ? (
          <Notice title="This venture is not on Explore">
            Its team may have taken it down, or the link is wrong.
          </Notice>
        ) : (
          <QueryError error={detail.error} onRetry={() => void detail.refetch()} />
        )}
      </article>
    );
  }

  const { text, leads } = venture;
  const canContact = leads.some((l) => l.userId !== me.id);
  return (
    <article className={md.detail} aria-labelledby="explore-title">
      {back}
      <header className={md.detailHead}>
        <PersonCharacter id={leads[0]?.userId ?? venture.id} className={md.detailCharacter} />
        <div>
          <h2 id="explore-title" className={md.detailTitle}>
            {venture.name}
          </h2>
          <p className={md.detailSub}>{text.topics.join(', ') || 'No topics yet'}</p>
        </div>
      </header>
      <p className={md.lead}>{text.oneLine || 'No one-line description yet.'}</p>

      <div className={cx(styles.block, styles.first)}>
        <StageProgress index={venture.stageIndex} label="How far it is" />
      </div>

      <dl className={md.facts}>
        <div className={md.fact}>
          <dt>The problem</dt>
          <dd className={styles.prose}>{text.problem || 'Not written yet.'}</dd>
        </div>
        <div className={md.fact}>
          <dt>The idea</dt>
          <dd className={styles.prose}>{text.idea || 'Not written yet.'}</dd>
        </div>
      </dl>

      <section className={styles.block} aria-labelledby="explore-calls">
        <h3 id="explore-calls" className={md.factLabel}>
          Open calls
        </h3>
        {venture.openCalls.length === 0 ? (
          <p className={styles.muted}>No open calls right now.</p>
        ) : (
          <ul className={styles.publicCalls}>
            {venture.openCalls.map((c) => (
              <li key={c.id}>
                <strong>{c.title}</strong>
                {callMeta(c) && <span className={styles.muted}>{callMeta(c)}</span>}
                {c.details.description && <p className={styles.prose}>{c.details.description}</p>}
                {c.details.skills.length > 0 && (
                  <ChipList>
                    {c.details.skills.map((s) => (
                      <Chip key={s}>{s}</Chip>
                    ))}
                  </ChipList>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={styles.block} aria-labelledby="explore-leads">
        <h3 id="explore-leads" className={md.factLabel}>
          Who leads it
        </h3>
        {leads.length === 0 ? (
          <p className={styles.muted}>The people leading it keep their pages private.</p>
        ) : (
          <ul className={cx(styles.team, styles.leads)}>
            {leads.map((l) => (
              <li key={l.userId}>
                <PersonAvatar id={l.userId} size={36} hover />
                <strong {...personHover(l.userId)}>
                  {l.userId === me.id ? `${l.name} (you)` : l.name}
                </strong>
                {l.userId !== me.id && (
                  <>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        openPerson(l.userId);
                      }}
                    >
                      See {firstName(l.name)}&apos;s page
                    </Button>
                    <ButtonLink
                      size="sm"
                      icon={<MessageSquare size={14} />}
                      to={`/app/messages?with=${encodeURIComponent(l.userId)}`}
                    >
                      Message {firstName(l.name)}
                    </ButtonLink>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
        {venture.workspaceId ? (
          <p className={styles.muted}>You are on this team. This is what everyone else sees.</p>
        ) : (
          canContact && <p className={styles.muted}>Want to help? Send them a message.</p>
        )}
        {venture.workspaceId && (
          <div>
            <ButtonLink size="sm" variant="secondary" to={`/app/ventures?v=${venture.workspaceId}`}>
              Open your team&apos;s page
            </ButtonLink>
          </div>
        )}
      </section>
    </article>
  );
}
