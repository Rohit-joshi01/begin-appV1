import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { useApi } from '~/app/providers/ApiProvider';
import { Monogram } from '~/components/cards/Monogram';
import { ButtonLink } from '~/components/ui/Button';
import { Bullet } from '~/components/ui/Chip';
import { LoadingRows, QueryError } from '~/components/ui/Feedback';
import { queries } from '~/lib/queries';
import { STAGES } from '~/lib/venture-format';
import { exploreHref } from './PostCard';
import { venturesToJoin } from './meet';
import styles from './Today.module.css';

/** In place of "Meet someone" for people who came to join a team: ventures to join. */
export function VenturesToJoin({ selfId }: { selfId: string }) {
  const api = useApi();
  const explore = useInfiniteQuery(queries.publicVentures(api));
  const profile = useQuery(queries.myProfile(api));
  const suggestions = venturesToJoin(explore.data?.pages[0]?.items ?? [], {
    skills: profile.data?.skills.map((s) => s.name) ?? [],
    interests: profile.data?.interests.map((s) => s.name) ?? [],
  }).slice(0, 3);

  return (
    <>
      <h2 className={styles.colTitle}>Ventures to join</h2>
      {explore.isPending && <LoadingRows rows={3} height={56} label="Loading ventures" />}
      {explore.isError && <QueryError error={explore.error} />}
      {explore.isSuccess && suggestions.length === 0 && (
        <p className={styles.muted}>
          No other team has put a venture on Explore yet. Check back soon, or start your own.
        </p>
      )}
      <ul className={styles.meet}>
        {suggestions.map((v) => {
          const lead = v.leads.find((l) => l.userId !== selfId);
          return (
            <li key={v.id} className={styles.meetRow}>
              <Link to={exploreHref(v.id)} className={styles.meetPerson}>
                <Monogram name={v.name} size={44} />
                <span className={styles.meetText}>
                  <span className={styles.meetName}>{v.name}</span>
                  <span className={styles.muted}>
                    {[
                      STAGES[v.stageIndex],
                      v.openCallCount
                        ? `${String(v.openCallCount)} open ${v.openCallCount === 1 ? 'call' : 'calls'}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                  {v.text.oneLine && <Bullet>{v.text.oneLine}</Bullet>}
                </span>
              </Link>
              {lead && (
                <ButtonLink
                  to={`/app/messages?with=${encodeURIComponent(lead.userId)}`}
                  variant="pop"
                  size="sm"
                  aria-label={`Message ${lead.name} about ${v.name}`}
                >
                  Hello
                </ButtonLink>
              )}
            </li>
          );
        })}
      </ul>
      {suggestions.length > 0 && (
        <Link to="/app/ventures?tab=explore" className={styles.seeAll}>
          See all ventures
        </Link>
      )}
    </>
  );
}
