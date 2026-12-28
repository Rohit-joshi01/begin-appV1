import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Inbox, Megaphone, MessageSquare, Plus } from 'lucide-react';
import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { Link } from 'react-router';
import { useApi } from '~/app/providers/ApiProvider';
import { ActivityCard } from '~/components/cards/ActivityCard';
import { MenuRow } from '~/components/cards/MenuRow';
import { PostMenu } from '~/components/cards/PostMenu';
import { Monogram } from '~/components/cards/Monogram';
import { Button, ButtonLink } from '~/components/ui/Button';
import { Bullet } from '~/components/ui/Chip';
import { EmptyState, LoadingRows, QueryError } from '~/components/ui/Feedback';
import { PersonAvatar } from '~/components/shared/PersonAvatar';
import { Character } from '~/components/illustrations/Character';
import { useSessionUser } from '~/hooks/useSessionUser';
import { firstName } from '~/lib/character';
import { cx } from '~/lib/cx';
import { shortDate } from '~/lib/dates';
import { academicLine, hoursLabel, parseHeadline } from '~/lib/profile-format';
import { queries } from '~/lib/queries';
import { STAGES } from '~/lib/venture-format';
import { useExtras, usePeopleState, useUi } from '~/stores/StoresProvider';
import { helloNote, rankPeople, whyYouTwo } from '../people/api';
import { receivedRequests } from '../requests/api';
import type { SaveTarget } from '../saved/api';
import { useMoveLocalSaves, useSaved } from '../saved/useSaved';
import { buildUpdates } from '../updates/model';
import { useLikes } from '../likes/useLikes';
import { canManageAsk, openAsks, type Ask } from '../ventures/api';
import type { FeedPost } from '../ventures/public-ventures';
import { useDeletePost } from '../ventures/useDeletePost';
import { meetMode } from './meet';
import { exploreHref, PostCard } from './PostCard';
import { VenturesToJoin } from './VenturesToJoin';
import styles from './Today.module.css';

type Tab = 'for-you' | 'asks';

export function Today({ greeting, day }: { greeting: string; day: string }) {
  const api = useApi();
  const me = useSessionUser();
  const profile = useQuery(queries.myProfile(api));
  // Came to join a team: suggest ventures to join instead of people (see meet.ts).
  const start = useExtras(me.id).start;
  const mode = meetMode(start, parseHeadline(profile.data?.headline).availability);
  const people = useQuery(queries.people(api));
  const ventures = useQuery(queries.ventures(api));
  const notifications = useQuery(queries.notifications(api));
  const timeline = useInfiniteQuery(queries.ventureFeed(api));
  const need = usePeopleState((s) => s.need);
  const hours = usePeopleState((s) => s.hours);
  const openPerson = useUi((s) => s.openPerson);
  const openSayHello = useUi((s) => s.openSayHello);
  const openPostAsk = useUi((s) => s.openPostAsk);
  const saves = useSaved();
  const removal = useDeletePost();
  const likes = useLikes();
  const [tab, setTab] = useState<Tab>('for-you');
  const [quickAsk, setQuickAsk] = useState('');
  const more = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = timeline;
  useMoveLocalSaves(ventures.data);

  // Load the next page as the end of the feed scrolls into view, like a timeline. The
  // "Show more" button stays as the fallback (no IntersectionObserver, keyboard users).
  useEffect(() => {
    const el = more.current;
    if (!el || !hasNextPage || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !isFetchingNextPage) void fetchNextPage();
      },
      { rootMargin: '600px 0px' },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const others = (people.data?.items ?? []).filter((p) => p.userId !== me.id);
  const matches = rankPeople(others, {
    need,
    hours,
    selfId: me.id,
    college: profile.data?.location,
  });
  const list = ventures.data ?? [];
  const asks = openAsks(list);
  // "<venture> started a page". Your asks already have their own cards, so their "needs help"
  // updates would only repeat them.
  const updates = buildUpdates(list).filter((u) => u.kind === 'venture');
  const loaded = timeline.data?.pages.flatMap((p) => p.items) ?? [];
  // Posts from your own teams already show as your asks and updates.
  const posts = loaded.filter((p) => p.venture.workspaceId === null);
  // While older posts are still to load, hold back your own items older than the last one
  // loaded, so the feed stays in time order as it grows.
  const horizon = hasNextPage ? (loaded.at(-1)?.at ?? null) : null;
  const inView = (at: string) => horizon === null || at >= horizon;
  const publicCalls = posts.filter((p) => p.openCall);
  const waiting = receivedRequests((notifications.data ?? []).filter((n) => !n.readAt)).length;
  const unreadMessages = (notifications.data ?? []).filter(
    (n) => n.type === 'task_commented' && !n.readAt,
  ).length;

  function submitAsk(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    openPostAsk({ title: quickAsk.trim() });
    setQuickAsk('');
  }

  function actionProps(target: SaveTarget | null) {
    return {
      liked: target ? likes.isLiked(target) : false,
      onLike: target
        ? () => {
            likes.toggle(target);
          }
        : undefined,
      saved: target ? saves.isSaved(target) : false,
      onSave: target
        ? () => {
            saves.toggle(target);
          }
        : undefined,
    };
  }

  /** The ⋯ menu on an ask you posted, or one in a venture you run. */
  function askMenu(ask: Ask) {
    const venture = list.find((v) => v.id === ask.ventureId);
    if (!canManageAsk(ask, venture, me.id)) return undefined;
    return (
      <PostMenu
        label={`More for the ask ${ask.title}`}
        items={[
          {
            label: 'Delete ask',
            danger: true,
            onSelect: () => {
              removal.request({ kind: 'ask', id: ask.id, title: ask.title });
            },
          },
        ]}
      />
    );
  }

  function askCard(ask: Ask) {
    const tags = [
      { label: STAGES[ask.stageIndex] ?? 'Idea', strong: true },
      ...ask.details.skills.map((s) => ({ label: s })),
      ...(ask.details.hours ? [{ label: `${ask.details.hours} h a week` }] : []),
    ];
    const sentence =
      ask.details.description ||
      `We need help to ${ask.title.charAt(0).toLowerCase()}${ask.title.slice(1)}.${ask.details.hours ? ` About ${ask.details.hours} hours a week.` : ''}`;
    return (
      <ActivityCard
        key={`ask-${ask.id}`}
        ventureName={ask.ventureName}
        ventureHref={`/app/ventures?v=${ask.ventureId}`}
        kind="Looking for help"
        badge={{ label: 'Needs help', tone: 'coral' }}
        date={shortDate(ask.createdAt)}
        body={sentence}
        tags={tags}
        {...actionProps({ kind: 'ask', targetId: ask.id })}
        menu={askMenu(ask)}
        action={
          // Saying hello is for people answering an ask, not for the person who posted it.
          ask.createdById === me.id ? undefined : (
            <ButtonLink to={`/app/messages?thread=${ask.id}`} variant="pop" size="sm">
              Say hello
            </ButtonLink>
          )
        }
      />
    );
  }

  function updateMenu(u: (typeof updates)[number]) {
    const venture = list.find((v) => v.id === u.ventureId);
    if (venture?.role !== 'owner') return undefined;
    return (
      <PostMenu
        label={`More for ${venture.name}`}
        items={[
          {
            label: 'Delete venture',
            danger: true,
            onSelect: () => {
              removal.request({ kind: 'venture', id: venture.id, name: venture.name });
            },
          },
        ]}
      />
    );
  }

  function updateTarget(u: (typeof updates)[number]): SaveTarget | null {
    const projectId = list.find((v) => v.id === u.ventureId)?.projectId;
    return projectId ? { kind: 'venture', targetId: projectId } : null;
  }

  const updateCards = updates.map((u) => (
    <ActivityCard
      key={u.id}
      ventureName={u.ventureName}
      ventureHref={`/app/ventures?v=${u.ventureId}`}
      kind="Venture update"
      badge={{ label: 'Update', tone: 'surface' }}
      date={shortDate(u.at)}
      body={u.title}
      headline
      meta={u.meta}
      {...actionProps(updateTarget(u))}
      menu={updateMenu(u)}
    />
  ));

  function postCard(post: FeedPost) {
    const key = `post:${post.id}`;
    const target: SaveTarget = post.openCall
      ? { kind: 'ask', targetId: post.openCall.id }
      : { kind: 'venture', targetId: post.venture.id };
    return (
      <PostCard
        key={key}
        post={post}
        viewerId={me.id}
        liked={likes.isLiked(target)}
        onLike={() => {
          likes.toggle(target);
        }}
        saved={saves.isSaved(target)}
        onSave={() => {
          saves.toggle(target);
        }}
      />
    );
  }

  const entries = [
    ...asks.map((a) => ({ at: a.createdAt, node: askCard(a) })),
    ...(tab === 'asks' ? [] : updates.map((u, i) => ({ at: u.at, node: updateCards[i] }))),
    ...posts
      .filter((p) => tab !== 'asks' || p.openCall)
      .map((p) => ({ at: p.at, node: postCard(p) })),
  ]
    .filter((e) => inView(e.at))
    .sort((a, b) => b.at.localeCompare(a.at));
  const feed = entries.map((e) => e.node);
  const feedPending = ventures.isPending || timeline.isPending;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.hello}>
          <h1 className={styles.title}>
            {greeting}, {firstName(me.name)}
          </h1>
          <p className={styles.day}>{day}</p>
        </div>
        {people.data && people.data.meta.total > 1 && (
          <Link to="/app/people" className={styles.campus}>
            <span className={styles.campusText}>
              <strong>On your campus</strong>
              <span>
                {people.data.meta.total - 1}{' '}
                {people.data.meta.total - 1 === 1 ? 'person' : 'people'} to meet
              </span>
            </span>
            <span className={styles.heads}>
              {others.slice(0, 5).map((p, i) => (
                <PersonAvatar
                  key={p.userId}
                  id={p.userId}
                  size={36}
                  ring={i < 4 ? 'coral' : 'ink'}
                />
              ))}
            </span>
          </Link>
        )}
      </header>

      <div className={styles.columns}>
        <aside className={styles.day1} aria-label="Your day">
          <h2 className={styles.colTitle}>Your day</h2>
          <nav className={styles.menu}>
            <MenuRow
              to="/app/requests"
              icon={Inbox}
              title="Requests"
              detail={waiting ? `${waiting} waiting` : 'Nothing waiting'}
              highlight={waiting > 0}
            />
            <MenuRow
              to="/app/messages"
              icon={MessageSquare}
              title="Messages"
              detail={unreadMessages ? `${unreadMessages} unread` : 'All read'}
              highlight={unreadMessages > 0}
            />
            <MenuRow
              to="/app/open-calls"
              icon={Megaphone}
              title="Open calls"
              detail={asks.length ? `${asks.length} in your ventures` : 'None open yet'}
            />
          </nav>
          <h2 className={cx(styles.colTitle, styles.spaced, styles.rule)}>Your ventures</h2>
          <ul className={styles.ventureList}>
            {list.map((v) => (
              <li key={v.id}>
                <Link to={`/app/ventures?v=${v.id}`} className={styles.ventureRow}>
                  <Monogram name={v.name} size={30} />
                  <span>
                    <span className={styles.ventureName}>{v.name}</span>
                    <span className={styles.ventureStage}>{STAGES[v.stageIndex]}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Link to="/app/ventures/new" className={styles.startVenture}>
            <Plus aria-hidden="true" /> Start a venture
          </Link>
        </aside>

        <section className={styles.feed} aria-label="Activity">
          <form className={styles.ask} onSubmit={submitAsk}>
            <span className={styles.askAvatar}>
              <PersonAvatar id={me.id} size={44} />
            </span>
            <label htmlFor="quick-ask" className="visually-hidden">
              What do you need help with?
            </label>
            <input
              id="quick-ask"
              className={styles.askInput}
              placeholder="What do you need help with?"
              value={quickAsk}
              onChange={(e) => {
                setQuickAsk(e.target.value);
              }}
              maxLength={200}
            />
            <Button type="submit" variant="coral">
              Post an ask
            </Button>
          </form>
          <div role="tablist" aria-label="Feed" className={styles.tabs}>
            {(
              [
                ['for-you', 'For you'],
                ['asks', 'Asks'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                className={cx(styles.tab, tab === key && styles.tabActive)}
                onClick={() => {
                  setTab(key);
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <div role="tabpanel" aria-label={tab}>
            {feedPending && <LoadingRows rows={3} height={140} label="Loading your feed" />}
            {ventures.isError && (
              <QueryError error={ventures.error} onRetry={() => void ventures.refetch()} />
            )}
            {timeline.isError && (
              <QueryError error={timeline.error} onRetry={() => void timeline.refetch()} />
            )}
            {!feedPending && !ventures.isError && feed.length === 0 && !hasNextPage && (
              <EmptyState
                title={list.length ? 'Quiet for now' : 'Your feed starts with a venture'}
                body={
                  list.length
                    ? 'Post an ask and it shows up here. Ventures other teams put on Explore show up here too.'
                    : 'Start a venture page or post an ask. Your team’s updates and ventures other teams put on Explore collect here.'
                }
                action={
                  list.length ? (
                    <Button
                      variant="coral"
                      onClick={() => {
                        openPostAsk();
                      }}
                    >
                      Post an ask
                    </Button>
                  ) : (
                    <ButtonLink to="/app/ventures/new">Start a venture</ButtonLink>
                  )
                }
                illustration={
                  <Character hair="bun" prop="megaphone" className={styles.emptyCharacter} />
                }
              />
            )}
            {feed}
            {hasNextPage && (
              <div ref={more} className={styles.more}>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isFetchingNextPage}
                  onClick={() => void fetchNextPage()}
                >
                  {isFetchingNextPage ? 'Loading…' : 'Show more'}
                </Button>
              </div>
            )}
            {!hasNextPage && posts.length > 0 && (
              <p className={cx(styles.muted, styles.end)}>You’re all caught up.</p>
            )}
            {timeline.isFetchNextPageError && (
              <p className={cx(styles.muted, styles.end)} role="alert">
                Couldn’t load more posts. Try again.
              </p>
            )}
          </div>
        </section>

        <aside className={styles.discover} aria-label="Discover">
          {mode === 'ventures' ? (
            <VenturesToJoin selfId={me.id} />
          ) : (
            <>
              <h2 className={styles.colTitle}>Meet someone</h2>
              {people.isPending && <LoadingRows rows={3} height={56} label="Loading people" />}
              {people.isError && <QueryError error={people.error} />}
              {people.isSuccess && matches.length === 0 && (
                <p className={styles.muted}>
                  No one else has made a page yet. Invite a friend from your campus.
                </p>
              )}
              <ul className={styles.meet}>
                {matches.slice(0, 3).map((m) => (
                  <li key={m.person.userId} className={styles.meetRow}>
                    <button
                      type="button"
                      className={styles.meetPerson}
                      onClick={() => {
                        openPerson(m.person.userId);
                      }}
                    >
                      <PersonAvatar id={m.person.userId} size={44} />
                      <span className={styles.meetText}>
                        <span className={styles.meetName}>{m.person.name}</span>
                        <span className={styles.muted}>
                          {academicLine(m.person.head) || m.person.location || 'On Begin'}
                        </span>
                        {m.person.skills.length > 0 && (
                          <Bullet>Can help with {m.reason ?? m.person.skills[0]}</Bullet>
                        )}
                      </span>
                    </button>
                    <Button
                      variant="pop"
                      size="sm"
                      aria-label={`Say hello to ${m.person.name}`}
                      title={whyYouTwo(m)}
                      onClick={() => {
                        openSayHello({
                          userId: m.person.userId,
                          name: m.person.name,
                          note: helloNote(m.person.name, need, hours, null),
                        });
                      }}
                    >
                      Hello
                    </Button>
                  </li>
                ))}
              </ul>
            </>
          )}
          <h2 className={cx(styles.colTitle, styles.spaced, styles.rule)}>Open calls near you</h2>
          {asks.length === 0 && publicCalls.length === 0 && ventures.isSuccess && (
            <p className={styles.muted}>Asks from your ventures and others on Begin appear here.</p>
          )}
          <ul className={styles.calls}>
            {asks.slice(0, 4).map((a) => (
              <li key={a.id}>
                <Link to={`/app/open-calls?ask=${a.id}`} className={styles.call}>
                  <span className={styles.callTitle}>{a.title}</span>
                  <span className={styles.muted}>
                    {[a.ventureName, hoursLabel(a.details.hours)].filter(Boolean).join(', ')}
                  </span>
                </Link>
              </li>
            ))}
            {publicCalls.slice(0, Math.max(0, 4 - asks.length)).map((p) => (
              <li key={p.id}>
                <Link to={exploreHref(p.venture.id)} className={styles.call}>
                  <span className={styles.callTitle}>{p.openCall?.title}</span>
                  <span className={styles.muted}>
                    {[p.venture.name, hoursLabel(p.openCall?.details.hours ?? null)]
                      .filter(Boolean)
                      .join(', ')}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      </div>
      {removal.dialog}
    </div>
  );
}
