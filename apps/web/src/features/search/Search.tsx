import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { useApi } from '~/app/providers/ApiProvider';
import { PageHeader } from '~/components/shared/PageHeader';
import { PersonAvatar } from '~/components/shared/PersonAvatar';
import { EmptyState, LoadingRows, QueryError } from '~/components/ui/Feedback';
import { useSessionUser } from '~/hooks/useSessionUser';
import { personHover } from '~/lib/person-hover';
import { queries } from '~/lib/queries';
import { STAGES } from '~/lib/venture-format';
import { useUi } from '~/stores/StoresProvider';
import { toPerson } from '../people/api';
import { searchAsks, searchVentures } from './model';
import styles from './Search.module.css';

export function Search({ q }: { q: string }) {
  const api = useApi();
  const me = useSessionUser();
  const openPerson = useUi((s) => s.openPerson);
  const people = useQuery({ ...queries.people(api, q), enabled: q.length > 0 });
  const ventures = useQuery(queries.ventures(api));
  const explore = useInfiniteQuery({ ...queries.publicVentures(api, q), enabled: q.length > 0 });

  if (!q) {
    return (
      <div className={styles.page}>
        <PageHeader title="Search" subtitle="Find people, ventures and asks." />
        <EmptyState
          title="What are you looking for?"
          body="Type a name, a skill like Figma, or a venture in the search bar at the top."
        />
      </div>
    );
  }

  const found = (people.data?.items ?? []).filter((p) => p.userId !== me.id).map(toPerson);
  const vs = searchVentures(ventures.data ?? [], q);
  const asks = searchAsks(ventures.data ?? [], q);
  // The caller's own ventures are listed above, whether or not they are on Explore.
  const others = (explore.data?.pages ?? [])
    .flatMap((p) => p.items)
    .filter((v) => v.workspaceId === null);
  const loading = people.isPending || ventures.isPending || explore.isPending;
  const failed = people.isError || ventures.isError || explore.isError;
  const nothing =
    !loading &&
    !failed &&
    found.length === 0 &&
    vs.length === 0 &&
    others.length === 0 &&
    asks.length === 0;

  return (
    <div className={styles.page}>
      <PageHeader title="Search" subtitle={<>Results for “{q}”</>} />
      {people.isError && <QueryError error={people.error} onRetry={() => void people.refetch()} />}
      {ventures.isError && (
        <QueryError error={ventures.error} onRetry={() => void ventures.refetch()} />
      )}
      {explore.isError && (
        <QueryError error={explore.error} onRetry={() => void explore.refetch()} />
      )}
      {loading ? (
        <LoadingRows rows={3} label="Searching" />
      ) : nothing ? (
        <EmptyState
          title="Nothing found"
          body="Try a skill, a first name or part of a venture name."
        />
      ) : (
        <div className={styles.sections}>
          <section aria-labelledby="r-people">
            <h2 id="r-people" className={styles.heading}>
              People <span className={styles.count}>{found.length}</span>
            </h2>
            {found.length === 0 ? (
              <p className={styles.muted}>No people match.</p>
            ) : (
              <ul className={styles.list}>
                {found.map((p) => (
                  <li key={p.userId}>
                    <button
                      type="button"
                      className={styles.row}
                      onClick={() => {
                        openPerson(p.userId);
                      }}
                    >
                      <PersonAvatar id={p.userId} size={40} hover />
                      <span>
                        <strong {...personHover(p.userId)}>{p.name}</strong>
                        <span className={styles.muted}>
                          {[p.head.branch, p.skills.slice(0, 3).join(', ')]
                            .filter(Boolean)
                            .join(' · ') || 'On Begin'}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="r-ventures">
            <h2 id="r-ventures" className={styles.heading}>
              Your ventures <span className={styles.count}>{vs.length}</span>
            </h2>
            {vs.length === 0 ? (
              <p className={styles.muted}>No ventures you are on match.</p>
            ) : (
              <ul className={styles.list}>
                {vs.map((v) => (
                  <li key={v.id}>
                    <Link className={styles.row} to={`/app/ventures?v=${v.id}`}>
                      <span>
                        <strong>{v.name}</strong>
                        <span className={styles.muted}>
                          {STAGES[v.stageIndex]} · {v.text.oneLine}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="r-explore">
            <h2 id="r-explore" className={styles.heading}>
              From other teams <span className={styles.count}>{others.length}</span>
            </h2>
            {others.length === 0 ? (
              <p className={styles.muted}>No ventures on Explore match.</p>
            ) : (
              <ul className={styles.list}>
                {others.map((v) => (
                  <li key={v.id}>
                    <Link className={styles.row} to={`/app/ventures?tab=explore&v=${v.id}`}>
                      <span>
                        <strong>{v.name}</strong>
                        <span className={styles.muted}>
                          {[STAGES[v.stageIndex], v.text.oneLine].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {explore.hasNextPage && (
              <p className={styles.muted}>
                <Link to={`/app/ventures?tab=explore&q=${encodeURIComponent(q)}`}>
                  See all matches on Explore
                </Link>
              </p>
            )}
          </section>
          <section aria-labelledby="r-asks">
            <h2 id="r-asks" className={styles.heading}>
              Open calls <span className={styles.count}>{asks.length}</span>
            </h2>
            {asks.length === 0 ? (
              <p className={styles.muted}>No open calls on your ventures match.</p>
            ) : (
              <ul className={styles.list}>
                {asks.map((a) => (
                  <li key={a.id}>
                    <Link className={styles.row} to={`/app/open-calls?ask=${a.id}`}>
                      <span>
                        <strong>{a.title}</strong>
                        <span className={styles.muted}>{a.ventureName}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <p className={styles.muted}>
            Open calls from other teams are not searchable here. You can find them on each
            venture&apos;s page in Explore.
          </p>
        </div>
      )}
    </div>
  );
}
