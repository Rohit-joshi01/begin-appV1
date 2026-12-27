/** @vitest-environment jsdom */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EMPTY_DRAFT, saveProfile } from '~/features/profile/api';
import { Search } from '~/features/search/Search';
import { createAsk, createVenture, fetchVentures, setPublic } from '~/features/ventures/api';
import { fetchPublicVenture, fetchPublicVentures } from '~/features/ventures/public-ventures';
import { StartVenture } from '~/features/ventures/StartVenture';
import { Ventures } from '~/features/ventures/Ventures';
import type { ApiClient } from '~/lib/api';
import { startBackend, type Backend } from './support/backend';
import { renderScreen, type ScreenUser } from './support/render';

interface Person {
  user: ScreenUser;
  api: ApiClient;
}

let backend: Backend;
let owner: Person;
let visitor: Person;
let washrId: string;

async function signUp(name: string): Promise<Person> {
  const { user, api } = await backend.user(name);
  const person = { user: { id: user.id, name: user.name, email: user.email }, api };
  await saveProfile(api, { ...EMPTY_DRAFT, name }, { user: person.user, profile: null });
  return person;
}

const draft = { problem: '', idea: '', topics: [], stageIndex: 0 };
const ventureOf = async (who: Person, id: string) =>
  (await fetchVentures(who.api)).find((v) => v.id === id)!;
const explore = (who: Person, query = '') =>
  renderScreen(<Ventures />, {
    ...who,
    path: '/app/ventures',
    url: `/app/ventures?tab=explore${query}`,
  });

beforeAll(async () => {
  backend = await startBackend();
  owner = await signUp('Meera Iyer');
  visitor = await signUp('Dev Patel');
  washrId = await createVenture(owner.api, {
    ...draft,
    name: 'Washr',
    oneLine: 'Laundry slots for hostels',
    problem: 'Queues',
    topics: ['hostel'],
    stageIndex: 1,
  });
  await createAsk(owner.api, await ventureOf(owner, washrId), {
    title: 'Design the booking screen',
    description: 'Two screens.',
    skills: ['figma'],
    hours: 4,
    role: 'teammate',
    gets: '',
  });
});

afterAll(() => {
  backend.cleanup();
});

describe('Explore', () => {
  it('is empty until a team publishes, because ventures start team-only', async () => {
    expect((await ventureOf(owner, washrId)).isPublic).toBe(false);
    explore(visitor);
    expect(await screen.findByText('Nothing on Explore yet')).toBeInTheDocument();
  });

  it('lets the owner put a venture on Explore', async () => {
    const user = userEvent.setup();
    renderScreen(<Ventures />, {
      ...owner,
      path: '/app/ventures',
      url: `/app/ventures?v=${washrId}`,
    });
    const toggle = await screen.findByRole('switch', { name: 'Show on Explore' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(toggle).toHaveAccessibleDescription(/Everyone on Begin can see/);
    await user.click(toggle);
    expect(await screen.findByText('Washr is on Explore now.')).toBeInTheDocument();
    await waitFor(() => {
      expect(toggle).toHaveAttribute('aria-checked', 'true');
    });
    expect((await ventureOf(owner, washrId)).isPublic).toBe(true);
  });

  it('shows a visitor the page, its open calls and who to message', async () => {
    const user = userEvent.setup();
    explore(visitor);
    const page = await screen.findByRole('article', { name: 'Washr' });
    expect(within(page).getByText('Laundry slots for hostels')).toBeInTheDocument();
    expect(within(page).getByText('Queues')).toBeInTheDocument();
    expect(within(page).getByText('Design the booking screen')).toBeInTheDocument();
    expect(within(page).getByText('teammate · 4 hours a week')).toBeInTheDocument();
    expect(within(page).getByRole('progressbar')).toHaveAttribute('aria-valuetext', 'Building MVP');
    expect(within(page).getByRole('link', { name: 'Message Meera' })).toHaveAttribute(
      'href',
      `/app/messages?with=${owner.user.id}`,
    );
    // Read-only: nothing here changes someone else's venture.
    expect(within(page).queryByRole('switch')).not.toBeInTheDocument();
    expect(within(page).queryByRole('button', { name: /Post an ask|Invite/ })).toBeNull();

    // It is not one of their own ventures.
    await user.click(screen.getByRole('radio', { name: 'Your ventures' }));
    expect(await screen.findByText('No ventures yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'see what others are building' })).toHaveAttribute(
      'href',
      '/app/ventures?tab=explore',
    );
  });

  it('tells the team it is their own venture', async () => {
    explore(owner);
    const page = await screen.findByRole('article', { name: 'Washr' });
    expect(within(page).getByText('Meera Iyer (you)')).toBeInTheDocument();
    expect(within(page).queryByRole('link', { name: /Message/ })).not.toBeInTheDocument();
    expect(within(page).getByRole('link', { name: "Open your team's page" })).toHaveAttribute(
      'href',
      `/app/ventures?v=${washrId}`,
    );
  });

  it('searches, and offers the full list when nothing matches', async () => {
    const user = userEvent.setup();
    const { router } = explore(visitor);
    await screen.findByRole('article', { name: 'Washr' });
    await user.type(screen.getByRole('searchbox', { name: 'Search ventures' }), 'rockets');
    await user.click(screen.getByRole('button', { name: 'Search' }));
    expect(await screen.findByText('No ventures match')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?tab=explore&q=rockets');
    await user.click(screen.getByRole('button', { name: 'Show all ventures' }));
    expect(await screen.findByRole('article', { name: 'Washr' })).toBeInTheDocument();
  });

  it('includes ventures from other teams in Search', async () => {
    renderScreen(<Search q="laundry" />, { ...visitor, path: '/app/search' });
    const others = await screen.findByRole('region', { name: /From other teams/ });
    const [listed] = (await fetchPublicVentures(visitor.api, 'laundry')).items;
    expect(within(others).getByRole('link', { name: /Washr/ })).toHaveAttribute(
      'href',
      `/app/ventures?tab=explore&v=${listed!.id}`,
    );
  });

  it('does not repeat your own ventures under other teams in Search', async () => {
    renderScreen(<Search q="laundry" />, { ...owner, path: '/app/search' });
    const others = await screen.findByRole('region', { name: /From other teams/ });
    expect(within(others).queryByRole('link', { name: /Washr/ })).not.toBeInTheDocument();
  });

  it('pages through a long list', async () => {
    const busy = await signUp('Busy Builder');
    for (let i = 0; i < 20; i += 1) {
      await createVenture(busy.api, {
        ...draft,
        name: `Batch ${i}`,
        oneLine: 'One of many',
        isPublic: true,
      });
    }
    const user = userEvent.setup();
    explore(visitor);
    const list = await screen.findByRole('list', { name: 'Ventures on Explore' });
    expect(within(list).getAllByRole('button')).toHaveLength(20);
    await user.click(screen.getByRole('button', { name: 'Show more ventures' }));
    await waitFor(() => {
      expect(within(list).getAllByRole('button')).toHaveLength(21);
    });
    expect(screen.queryByRole('button', { name: 'Show more ventures' })).not.toBeInTheDocument();
  });

  it('explains a link to a venture that was taken off Explore', async () => {
    const [listed] = (await fetchPublicVentures(visitor.api, 'laundry')).items;
    await setPublic(owner.api, await ventureOf(owner, washrId), false);
    await expect(fetchPublicVenture(visitor.api, listed!.id)).rejects.toMatchObject({
      code: 'RESOURCE_NOT_FOUND',
    });
    explore(visitor, `&v=${listed!.id}`);
    expect(await screen.findByText('This venture is not on Explore')).toBeInTheDocument();
  });
});

describe('Start a venture', () => {
  it('stays team-only unless the person turns Explore on', async () => {
    const founder = await signUp('New Founder');
    const user = userEvent.setup();
    const create = async (name: string, publish: boolean) => {
      const view = renderScreen(<StartVenture />, { ...founder, path: '/app/ventures/new' });
      await user.type(await screen.findByRole('textbox', { name: 'Name' }), name);
      await user.type(screen.getByRole('textbox', { name: /One line about it/ }), 'A line');
      const toggle = screen.getByRole('switch', { name: 'Show on Explore' });
      expect(toggle).toHaveAttribute('aria-checked', 'false');
      expect(screen.getByText('Your venture page, as your team sees it')).toBeInTheDocument();
      if (publish) await user.click(toggle);
      await user.click(screen.getByRole('button', { name: 'Create the page' }));
      await screen.findByTestId('elsewhere');
      view.unmount();
    };
    await create('Quiet one', false);
    await create('Loud one', true);
    const mine = await fetchVentures(founder.api);
    expect(Object.fromEntries(mine.map((v) => [v.name, v.isPublic]))).toEqual({
      'Quiet one': false,
      'Loud one': true,
    });
  });
});
