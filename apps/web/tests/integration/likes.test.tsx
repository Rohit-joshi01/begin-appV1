/** @vitest-environment jsdom */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fetchLikes } from '~/features/likes/api';
import { EMPTY_DRAFT, saveProfile } from '~/features/profile/api';
import { fetchNotifications } from '~/features/requests/api';
import { Today } from '~/features/today/Today';
import { Updates } from '~/features/updates/Updates';
import { createAsk, createVenture, fetchVentures, setPublic } from '~/features/ventures/api';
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
let askId: string;

async function signUp(name: string): Promise<Person> {
  const { user, api } = await backend.user(name);
  const person = { user: { id: user.id, name: user.name, email: user.email }, api };
  await saveProfile(api, { ...EMPTY_DRAFT, name }, { user: person.user, profile: null });
  return person;
}

const ventureOf = async (who: Person, id: string) =>
  (await fetchVentures(who.api)).find((v) => v.id === id)!;
const today = async (who: Person) => {
  const rendered = renderScreen(<Today greeting="Hello" day="Monday" />, { ...who, path: '/app' });
  await screen.findByRole('tabpanel');
  return rendered;
};

beforeAll(async () => {
  backend = await startBackend();
  meera = await signUp('Meera Iyer');
  dev = await signUp('Dev Patel');
  const id = await createVenture(meera.api, {
    name: 'Washr',
    oneLine: 'Laundry slots for hostels',
    problem: '',
    idea: '',
    topics: [],
    stageIndex: 0,
  });
  await setPublic(meera.api, await ventureOf(meera, id), true);
  askId = await createAsk(meera.api, await ventureOf(meera, id), {
    title: 'Design the poster',
    description: '',
    skills: [],
    hours: 2,
    role: 'teammate',
    gets: '',
  });
});

afterAll(() => {
  backend.cleanup();
});

describe('Likes', () => {
  it("likes another team's post and tells its creator, who can open it from Updates", async () => {
    const user = userEvent.setup();
    const feed = await today(dev);
    const post = await within(screen.getByRole('tabpanel')).findByRole('article', {
      name: /Washr: Design the poster/,
    });
    await user.click(within(post).getByRole('button', { name: 'Like' }));
    const liked = await within(post).findByRole('button', { name: 'Liked' });
    expect(liked).toHaveAttribute('aria-pressed', 'true');
    await waitFor(async () => {
      expect((await fetchLikes(dev.api)).map((l) => l.targetId)).toEqual([askId]);
    });
    feed.unmount();

    // The heart stays filled on the next visit: likes are on the account.
    await today(dev);
    const again = await within(screen.getByRole('tabpanel')).findByRole('article', {
      name: /Washr: Design the poster/,
    });
    expect(await within(again).findByRole('button', { name: 'Liked' })).toBeInTheDocument();

    renderScreen(<Updates />, { ...meera, path: '/app/updates' });
    const link = await screen.findByRole('link', {
      name: 'Dev Patel liked your ask: Design the poster',
    });
    expect(link).toHaveAttribute('href', `/app/open-calls?ask=${askId}`);
  });

  it('takes a like back without telling anyone again', async () => {
    const user = userEvent.setup();
    await today(dev);
    const post = await within(screen.getByRole('tabpanel')).findByRole('article', {
      name: /Washr: Design the poster/,
    });
    await user.click(await within(post).findByRole('button', { name: 'Liked' }));
    expect(await within(post).findByRole('button', { name: 'Like' })).toBeInTheDocument();
    await waitFor(async () => {
      expect(await fetchLikes(dev.api)).toEqual([]);
    });
    await user.click(within(post).getByRole('button', { name: 'Like' }));
    await within(post).findByRole('button', { name: 'Liked' });
    await waitFor(async () => {
      expect(await fetchLikes(dev.api)).toHaveLength(1);
    });
    const notes = (await fetchNotifications(meera.api)).filter((n) => n.type === 'post_liked');
    expect(notes).toHaveLength(1);
  });
});
