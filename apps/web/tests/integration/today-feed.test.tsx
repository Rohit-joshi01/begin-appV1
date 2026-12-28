/** @vitest-environment jsdom */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EMPTY_DRAFT, saveProfile } from '~/features/profile/api';
import { Today } from '~/features/today/Today';
import { DEFAULT_EXTRAS } from '~/stores/local';
import { createAsk, createVenture, fetchVentures, setPublic } from '~/features/ventures/api';
import { fetchVentureFeed } from '~/features/ventures/public-ventures';
import type { ApiClient } from '~/lib/api';
import { startBackend, type Backend } from './support/backend';
import { renderScreen, type ScreenUser } from './support/render';

interface Person {
  user: ScreenUser;
  api: ApiClient;
}

let backend: Backend;
let meera: Person;
let dev: Person;

async function signUp(name: string): Promise<Person> {
  const { user, api } = await backend.user(name);
  const person = { user: { id: user.id, name: user.name, email: user.email }, api };
  await saveProfile(api, { ...EMPTY_DRAFT, name }, { user: person.user, profile: null });
  return person;
}

const draft = { problem: '', idea: '', topics: [], stageIndex: 0 };
const ventureOf = async (who: Person, id: string) =>
  (await fetchVentures(who.api)).find((v) => v.id === id)!;
const ask = (title: string) => ({
  title,
  description: '',
  skills: ['figma'],
  hours: 3,
  role: 'teammate',
  gets: '',
});
async function today(who: Person) {
  const rendered = renderScreen(<Today greeting="Good morning" day="Monday 28 December" />, {
    ...who,
    path: '/app',
  });
  await screen.findByRole('tabpanel');
  return rendered;
}
const feed = () => within(screen.getByRole('tabpanel'));

beforeAll(async () => {
  backend = await startBackend();
  meera = await signUp('Meera Iyer');
  dev = await signUp('Dev Patel');

  // Dev's team keeps its venture to itself; it must never reach Meera's feed.
  await createVenture(dev.api, { ...draft, name: 'Quiet Lab', oneLine: 'Not public' });

  // Meera's team puts Washr on Explore, then posts 20 open calls: 21 posts, one more than
  // the first page of the timeline.
  const washrId = await createVenture(meera.api, {
    ...draft,
    name: 'Washr',
    oneLine: 'Laundry slots for hostels',
    stageIndex: 1,
  });
  await setPublic(meera.api, await ventureOf(meera, washrId), true);
  const washr = await ventureOf(meera, washrId);
  for (let i = 1; i <= 20; i++) await createAsk(meera.api, washr, ask(`Call number ${i}`));
});

afterAll(() => {
  backend.cleanup();
});

/** The onboarding choice, as the browser keeps it. */
function startedWith(who: Person, start: 'idea' | 'join' | 'both') {
  localStorage.setItem(
    'begin-local',
    JSON.stringify({
      state: { saved: {}, extras: { [who.user.id]: { ...DEFAULT_EXTRAS, start } } },
      version: 1,
    }),
  );
}

describe('Meet someone', () => {
  it('suggests ventures to join to someone who came to join a team', async () => {
    startedWith(dev, 'join');
    await today(dev);
    const side = within(screen.getByRole('complementary', { name: 'Discover' }));
    expect(await side.findByRole('heading', { name: 'Ventures to join' })).toBeInTheDocument();
    expect(side.queryByRole('heading', { name: 'Meet someone' })).not.toBeInTheDocument();
    const washr = await side.findByRole('link', { name: /^Washr/ });
    expect(washr).toHaveAttribute('href', expect.stringContaining('tab=explore'));
    expect(within(washr).getByText('Building MVP · 20 open calls')).toBeInTheDocument();
    expect(side.getByRole('link', { name: 'Message Meera Iyer about Washr' })).toHaveAttribute(
      'href',
      `/app/messages?with=${meera.user.id}`,
    );
    // Dev's own team's venture is not one to join.
    expect(side.queryByText('Quiet Lab')).not.toBeInTheDocument();
  });

  it('suggests people to someone with an idea', async () => {
    startedWith(dev, 'idea');
    await today(dev);
    const side = within(screen.getByRole('complementary', { name: 'Discover' }));
    expect(await side.findByRole('heading', { name: 'Meet someone' })).toBeInTheDocument();
    expect(side.queryByRole('heading', { name: 'Ventures to join' })).not.toBeInTheDocument();
    expect(
      await side.findByRole('button', { name: 'Say hello to Meera Iyer' }),
    ).toBeInTheDocument();
  });
});

describe('Today timeline', () => {
  it("shows another team's public posts, newest first, with who posted them", async () => {
    await today(dev);
    const first = await feed().findAllByRole('article');
    expect(within(first[0]!).getByText('Call number 20')).toBeInTheDocument();
    expect(within(first[0]!).getByText('Meera Iyer')).toBeInTheDocument();
    expect(within(first[0]!).getByRole('link', { name: 'Washr' })).toHaveAttribute(
      'href',
      expect.stringContaining('/app/ventures?tab=explore&v='),
    );
    expect(within(first[0]!).getByRole('link', { name: 'Message Meera' })).toHaveAttribute(
      'href',
      `/app/messages?with=${encodeURIComponent(meera.user.id)}`,
    );
    expect(feed().queryByText('Not public')).not.toBeInTheDocument();
  });

  it('loads older posts on demand and keeps your own team items in time order', async () => {
    const user = userEvent.setup();
    await today(dev);
    await feed().findByText('Call number 20');
    // Dev's own venture is older than every Washr post loaded so far, so it waits its turn.
    expect(feed().queryByText('Quiet Lab started a page')).not.toBeInTheDocument();

    await user.click(feed().getByRole('button', { name: 'Show more' }));
    expect(await feed().findByText('Laundry slots for hostels')).toBeInTheDocument();
    expect(feed().getByText('Quiet Lab started a page')).toBeInTheDocument();
    expect(feed().getByText('You’re all caught up.')).toBeInTheDocument();
    expect(feed().queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument();

    const titles = feed()
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent);
    expect(titles.indexOf('Call number 1')).toBeLessThan(titles.indexOf('Washr'));
    expect(titles.indexOf('Washr')).toBeLessThan(titles.indexOf('Quiet Lab started a page'));
  });

  it('filters the timeline to asks, with no separate Updates tab', async () => {
    const user = userEvent.setup();
    await today(dev);
    await feed().findByText('Call number 20');
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['For you', 'Asks']);
    await user.click(feed().getByRole('button', { name: 'Show more' }));
    expect(await feed().findByText('Quiet Lab started a page')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Asks' }));
    await waitFor(() => {
      expect(feed().queryByText('Quiet Lab started a page')).not.toBeInTheDocument();
    });
    expect(feed().queryByText('Laundry slots for hostels')).not.toBeInTheDocument();
    expect(feed().getByText('Call number 1')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'For you' }));
    expect(await feed().findByText('Quiet Lab started a page')).toBeInTheDocument();
  });

  it("does not repeat your own team's posts", async () => {
    await today(meera);
    // Once as Meera's own ask card: not again as a "needs help" update or a timeline post.
    expect(await feed().findAllByText(/help to call number 20\./)).toHaveLength(1);
    expect(feed().queryByText(/needs help: Call number 20/)).not.toBeInTheDocument();
    expect(feed().queryAllByRole('link', { name: /^Message / })).toHaveLength(0);
    const page = await fetchVentureFeed(meera.api, null);
    expect(page.items.every((p) => p.venture.workspaceId !== null)).toBe(true);
  });

  it("opens a post's venture when the post is clicked, with no See venture button", async () => {
    const user = userEvent.setup();
    const { router } = await today(dev);
    const post = (await feed().findByText('Call number 20')).closest('article')!;
    expect(within(post).queryByRole('link', { name: 'See venture' })).not.toBeInTheDocument();

    // The post's own buttons keep their job and do not navigate.
    await user.click(within(post).getByRole('button', { name: 'Like' }));
    expect(await within(post).findByRole('button', { name: 'Liked' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/app');

    await user.click(within(post).getByText('Call number 20'));
    expect(await screen.findByTestId('elsewhere')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/app/ventures');
    const params = new URLSearchParams(router.state.location.search);
    expect(params.get('tab')).toBe('explore');
    expect(params.get('v')).toBeTruthy();
  });

  it("opens your own team's venture page from its cards", async () => {
    const user = userEvent.setup();
    const { router } = await today(meera);
    const card = (await feed().findByText(/help to call number 20\./)).closest('article')!;
    expect(within(card).queryByRole('link', { name: 'See venture' })).not.toBeInTheDocument();
    await user.click(within(card).getByText(/help to call number 20\./));
    expect(await screen.findByTestId('elsewhere')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/app/ventures');
    expect(new URLSearchParams(router.state.location.search).get('tab')).toBeNull();
  });

  it('shows no Say hello on asks you posted yourself', async () => {
    await today(meera);
    await feed().findByText(/help to call number 20\./);
    await userEvent.setup().click(screen.getByRole('tab', { name: 'Asks' }));
    expect(await feed().findAllByRole('article')).not.toHaveLength(0);
    expect(feed().queryByRole('link', { name: 'Say hello' })).not.toBeInTheDocument();
  });

  it('opens a chat with the person when their name on a post is clicked', async () => {
    const user = userEvent.setup();
    const { router } = await today(dev);
    const post = (await feed().findByText('Call number 20')).closest('article')!;
    await user.click(within(post).getByRole('link', { name: 'Message Meera Iyer' }));
    expect(await screen.findByTestId('elsewhere')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/app/messages');
    expect(new URLSearchParams(router.state.location.search).get('with')).toBe(meera.user.id);
  });
});
