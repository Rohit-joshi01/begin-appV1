/** @vitest-environment jsdom */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { OpenCalls } from '~/features/open-calls/OpenCalls';
import { EMPTY_DRAFT, saveProfile } from '~/features/profile/api';
import { fetchSaved, saveItem } from '~/features/saved/api';
import { Settings } from '~/features/settings/Settings';
import { Today } from '~/features/today/Today';
import { acceptRequest } from '~/features/requests/api';
import {
  createAsk,
  createVenture,
  fetchVentures,
  inviteToVenture,
  setPublic,
} from '~/features/ventures/api';
import { Ventures } from '~/features/ventures/Ventures';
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
  skills: [],
  hours: 2,
  role: 'teammate',
  gets: '',
});

/** A venture of Meera's, on Explore, with one open call. */
async function publicVenture(name: string, call: string) {
  const id = await createVenture(meera.api, { ...draft, name, oneLine: `${name} one line` });
  await setPublic(meera.api, await ventureOf(meera, id), true);
  const venture = await ventureOf(meera, id);
  const askId = await createAsk(meera.api, venture, ask(call));
  return { id, projectId: venture.projectId!, askId };
}

async function today(who: Person) {
  const rendered = renderScreen(<Today greeting="Hello" day="Monday" />, {
    ...who,
    path: '/app',
  });
  await screen.findByRole('tabpanel');
  return rendered;
}
const settings = (who: Person) => renderScreen(<Settings />, { ...who, path: '/app/settings' });

beforeAll(async () => {
  backend = await startBackend();
  meera = await signUp('Meera Iyer');
  dev = await signUp('Dev Patel');
});

afterAll(() => {
  backend.cleanup();
});

describe('Saved posts', () => {
  it("saves another team's posts to your account and lists them in Settings", async () => {
    const user = userEvent.setup();
    const washr = await publicVenture('Washr', 'Design the poster');

    const feed = await today(dev);
    const post = async (label: RegExp) =>
      within(screen.getByRole('tabpanel')).findByRole('article', { name: label });
    await user.click(
      within(await post(/Washr: Design the poster/)).getByRole('button', { name: 'Save' }),
    );
    expect(await screen.findByText(/Find it in Settings/)).toBeInTheDocument();
    await user.click(
      within(await post(/Washr: new venture/)).getByRole('button', { name: 'Save' }),
    );
    await waitFor(async () => {
      expect(await fetchSaved(dev.api)).toHaveLength(2);
    });
    expect(
      within(await post(/Washr: Design the poster/)).getByRole('button', { name: 'Saved' }),
    ).toHaveAttribute('aria-pressed', 'true');
    feed.unmount();

    // A fresh query cache, as on another device: the saves come from the account.
    settings(dev);
    const section = await screen.findByRole('region', { name: 'Saved' });
    const links = await within(section).findAllByRole('link');
    expect(links.map((l) => l.textContent)).toEqual([
      'WashrVenture · Washr one line',
      'Design the posterWashr · 2 h a week',
    ]);
    // Dev isn't on the team, so both open the venture's page on Explore.
    for (const link of links) {
      expect(link).toHaveAttribute('href', `/app/ventures?tab=explore&v=${washr.projectId}`);
    }
    await user.click(
      within(section).getByRole('button', { name: 'Remove Design the poster from saved' }),
    );
    await waitFor(() => {
      expect(within(section).queryByText('Design the poster')).not.toBeInTheDocument();
    });
    expect((await fetchSaved(dev.api)).map((s) => s.kind)).toEqual(['venture']);
  });

  it('moves posts saved on this device to the account, once', async () => {
    const solo = await signUp('Solo Saver');
    const id = await createVenture(solo.api, { ...draft, name: 'Bench', oneLine: '' });
    const askId = await createAsk(solo.api, await ventureOf(solo, id), ask('Solder sensors'));
    localStorage.setItem(
      'begin-local',
      JSON.stringify({
        state: {
          saved: { [`ask:${askId}`]: true, 'ask:gone-forever': true, 'person:someone': true },
          related: {},
          extras: {},
        },
        version: 1,
      }),
    );

    await today(solo);
    await waitFor(async () => {
      expect((await fetchSaved(solo.api)).map((s) => s.targetId)).toEqual([askId]);
    });
    // Moved (or no longer there) posts leave the browser; saved people stay.
    await waitFor(() => {
      const stored = JSON.parse(localStorage.getItem('begin-local') ?? '{}') as {
        state: { saved: Record<string, true> };
      };
      expect(stored.state.saved).toEqual({ 'person:someone': true });
    });
    const card = (await screen.findByText(/help to solder sensors/)).closest('article')!;
    expect(await within(card).findByRole('button', { name: 'Saved' })).toBeInTheDocument();
  });
});

describe('Deleting', () => {
  it('deletes an ask from the ⋯ menu on your own post in Today', async () => {
    const user = userEvent.setup();
    const team = await publicVenture('Notes Bot', 'Throwaway call');
    await saveItem(dev.api, { kind: 'ask', targetId: team.askId });

    // On Dev's feed it is someone else's post: no menu.
    const devFeed = await today(dev);
    const theirs = await within(screen.getByRole('tabpanel')).findByRole('article', {
      name: /Notes Bot: Throwaway call/,
    });
    expect(within(theirs).queryByRole('button', { name: /More for/ })).not.toBeInTheDocument();
    devFeed.unmount();

    await today(meera);
    const card = (await screen.findByText(/help to throwaway call/)).closest('article')!;
    await user.click(within(card).getByRole('button', { name: 'More for the ask Throwaway call' }));
    await user.click(screen.getByRole('menuitem', { name: 'Delete ask' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete this ask?' });
    // Cancel keeps it.
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(within(card).getByRole('button', { name: 'More for the ask Throwaway call' }));
    await user.click(screen.getByRole('menuitem', { name: 'Delete ask' }));
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete ask' }),
    );
    expect(await screen.findByText('Ask deleted.')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText(/help to throwaway call/)).not.toBeInTheDocument();
    });
    // The dialog's clicks never opened the venture behind it.
    expect(screen.queryByTestId('elsewhere')).not.toBeInTheDocument();
    const venture = await ventureOf(meera, team.id);
    expect(venture.asks).toHaveLength(0);
    // It is gone from Dev's Saved too.
    expect((await fetchSaved(dev.api)).map((s) => s.targetId)).not.toContain(team.askId);
  });

  it('deletes an ask from its page in Open calls', async () => {
    const user = userEvent.setup();
    const id = await createVenture(meera.api, { ...draft, name: 'Dorm Swap', oneLine: '' });
    const askId = await createAsk(meera.api, await ventureOf(meera, id), ask('Find movers'));
    renderScreen(<OpenCalls />, {
      ...meera,
      path: '/app/open-calls',
      url: `/app/open-calls?ask=${askId}`,
    });
    await screen.findByRole('heading', { name: 'Find movers' });
    await user.click(screen.getByRole('button', { name: 'Delete this ask' }));
    await user.click(
      within(screen.getByRole('dialog', { name: 'Delete this ask?' })).getByRole('button', {
        name: 'Delete ask',
      }),
    );
    expect(await screen.findByText('Ask deleted.')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Find movers' })).not.toBeInTheDocument();
    });
    expect((await ventureOf(meera, id)).asks).toHaveLength(0);
  });

  it('lets the owner delete a venture from its page, and takes it out of Saved', async () => {
    const user = userEvent.setup();
    const temp = await publicVenture('Temp Co', 'Short call');
    await saveItem(dev.api, { kind: 'venture', targetId: temp.projectId });

    renderScreen(<Ventures />, {
      ...meera,
      path: '/app/ventures',
      url: `/app/ventures?v=${temp.id}`,
    });
    await screen.findByRole('heading', { name: 'Temp Co' });
    await user.click(screen.getByRole('button', { name: 'Delete venture' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete Temp Co?' });
    await user.click(within(dialog).getByRole('button', { name: 'Delete venture' }));
    expect(await screen.findByText('Venture deleted.')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Temp Co' })).not.toBeInTheDocument();
    });
    expect((await fetchVentures(meera.api)).some((v) => v.id === temp.id)).toBe(false);
    expect((await fetchSaved(dev.api)).map((s) => s.targetId)).not.toContain(temp.projectId);
  });

  it("offers no delete to a teammate on the owner's venture and ask", async () => {
    const id = await createVenture(meera.api, { ...draft, name: 'Team Co', oneLine: '' });
    await createAsk(meera.api, await ventureOf(meera, id), ask('Owner call'));
    await acceptRequest(dev.api, await inviteToVenture(meera.api, id, dev.user.email));

    const page = renderScreen(<Ventures />, {
      ...dev,
      path: '/app/ventures',
      url: `/app/ventures?v=${id}`,
    });
    await screen.findByRole('heading', { name: 'Team Co' });
    expect(screen.queryByRole('button', { name: 'Delete venture' })).not.toBeInTheDocument();
    page.unmount();

    await today(dev);
    const card = (await screen.findByText(/help to owner call/)).closest('article')!;
    expect(within(card).queryByRole('button', { name: /More for/ })).not.toBeInTheDocument();
  });
});
