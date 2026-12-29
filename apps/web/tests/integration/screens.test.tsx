/** @vitest-environment jsdom */
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { OpenCalls } from '~/features/open-calls/OpenCalls';
import { PostAskDialog } from '~/features/open-calls/PostAskDialog';
import { People } from '~/features/people/People';
import { EMPTY_DRAFT, saveProfile } from '~/features/profile/api';
import { revokeRequest } from '~/features/requests/api';
import { Requests } from '~/features/requests/Requests';
import {
  closeAsk,
  createAsk,
  createVenture,
  fetchVentures,
  inviteToVenture,
} from '~/features/ventures/api';
import { Settings } from '~/features/settings/Settings';
import { Today } from '~/features/today/Today';
import { Ventures } from '~/features/ventures/Ventures';
import type { ApiClient } from '~/lib/api';
import { startBackend, type Backend } from './support/backend';
import { renderScreen, type ScreenUser } from './support/render';

let backend: Backend;
let owner: { user: ScreenUser; api: ApiClient };
let member: { user: ScreenUser; api: ApiClient };
let ventureId: string;
let askId: string;

async function signUp(name: string) {
  const { user, api } = await backend.user(name);
  return { user: { id: user.id, name: user.name, email: user.email }, api };
}

beforeAll(async () => {
  backend = await startBackend();
  owner = await signUp('Meera Iyer');
  member = await signUp('Dev Patel');
  await saveProfile(
    owner.api,
    { ...EMPTY_DRAFT, name: 'Meera Iyer', skills: ['figma'] },
    { user: owner.user, profile: null },
  );
  await saveProfile(
    member.api,
    {
      ...EMPTY_DRAFT,
      name: 'Dev Patel',
      skills: ['motion design'],
      hours: 3,
      availability: 'Open to join',
      about: 'Motion and brand.',
    },
    { user: member.user, profile: null },
  );
  ventureId = await createVenture(owner.api, {
    name: 'Washr',
    oneLine: 'Laundry slots for hostels',
    problem: '',
    idea: '',
    topics: ['hostel'],
    stageIndex: 1,
  });
  const venture = (await fetchVentures(owner.api))[0]!;
  askId = await createAsk(owner.api, venture, {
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

describe('Requests', () => {
  it('invites by email from the venture page, and says who was invited', async () => {
    const user = userEvent.setup();
    renderScreen(<Ventures />, {
      ...owner,
      path: '/app/ventures',
      url: `/app/ventures?v=${ventureId}`,
    });
    const field = await screen.findByLabelText('Invite someone to the team');
    const invite = screen.getByRole('button', { name: 'Invite' });
    await user.type(field, 'stranger@example.com');
    await user.click(invite);
    expect(await screen.findByText(/^Nobody on Begin uses this email/)).toBeInTheDocument();
    expect(screen.queryByText(/is invited/)).not.toBeInTheDocument();

    await user.clear(field);
    await user.type(field, member.user.email);
    await user.click(invite);
    const notice = await screen.findByText(/is invited/);
    expect(notice).toHaveTextContent(`${member.user.email} is invited.`);
    expect(field).toHaveValue('');
    expect(screen.queryByText(/^Nobody on Begin/)).not.toBeInTheDocument();
    expect(document.querySelector('code')).toBeNull();
  });

  it('shows a received invite and joins with one press', async () => {
    const user = userEvent.setup();
    // The name is its own element (it has the profile card), so compare the whole line.
    const invite = (_: string, el: Element | null) =>
      el?.tagName === 'P' && el.textContent === 'Meera Iyer invited you to join Washr';
    renderScreen(<Requests />, { ...member, path: '/app/requests' });
    expect(await screen.findByText(invite)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Accept' }));
    expect(await screen.findByText(/You are on the Washr team now/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open the venture' })).toHaveAttribute(
      'href',
      `/app/ventures?v=${ventureId}`,
    );
    expect(screen.getByText('You joined Washr.')).toBeInTheDocument();
    expect(screen.queryByText(invite)).not.toBeInTheDocument();
  });

  it('declines an invite, and explains one that was withdrawn meanwhile', async () => {
    const user = userEvent.setup();
    const picky = await signUp('Picky Person');
    await inviteToVenture(owner.api, ventureId, picky.user.email);
    renderScreen(<Requests />, { ...picky, path: '/app/requests' });
    await user.click(await screen.findByRole('button', { name: 'Decline' }));
    expect(await screen.findByText('Nothing waiting at your gate')).toBeInTheDocument();

    cleanup();
    const inviteId = await inviteToVenture(owner.api, ventureId, picky.user.email);
    renderScreen(<Requests />, { ...picky, path: '/app/requests' });
    const accept = await screen.findByRole('button', { name: 'Accept' });
    await revokeRequest(owner.api, { id: inviteId, workspaceId: ventureId });
    await user.click(accept);
    expect(
      await screen.findByText('This invite is no longer open. Ask them for a new one.'),
    ).toBeInTheDocument();
    expect(await screen.findByText('Nothing waiting at your gate')).toBeInTheDocument();
  });

  it('lists the invite on the sender side', async () => {
    const other = await signUp('Sana Q');
    await inviteToVenture(owner.api, ventureId, other.user.email);
    renderScreen(<Requests />, { ...owner, path: '/app/requests', url: '/app/requests?tab=sent' });
    expect(await screen.findByText(other.user.email, { exact: false })).toBeInTheDocument();
    const row = screen.getByText(other.user.email, { exact: false }).closest('li')!;
    expect(within(row).getByRole('button', { name: 'Withdraw' })).toBeInTheDocument();
  });

  it('shows an empty state when nothing is waiting', async () => {
    const lonely = await signUp('Lonely Person');
    renderScreen(<Requests />, { ...lonely, path: '/app/requests' });
    expect(await screen.findByText('Nothing waiting at your gate')).toBeInTheDocument();
  });
});

describe('Open calls', () => {
  it('tells a member who is not on the page why they cannot help yet', async () => {
    renderScreen(<OpenCalls />, { ...member, path: '/app/open-calls' });
    expect(
      await screen.findByRole('heading', { name: 'Design the booking screen' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/not on its page yet/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'I can help' })).not.toBeInTheDocument();
  });

  it('lets the owner add the member to the page, then the member can help', async () => {
    const user = userEvent.setup();
    const ownerView = renderScreen(<Ventures />, {
      ...owner,
      path: '/app/ventures',
      url: `/app/ventures?v=${ventureId}`,
    });
    await user.click(await screen.findByRole('button', { name: /Add to the page/ }));
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /Add to the page/ })).not.toBeInTheDocument();
    });
    ownerView.unmount();

    renderScreen(<OpenCalls />, {
      ...member,
      path: '/app/open-calls',
      url: `/app/open-calls?ask=${askId}`,
    });
    await user.click(await screen.findByRole('button', { name: 'I can help' }));
    expect(await screen.findByText(/You are on it/)).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'You are helping' }));
    expect(await screen.findByText(/^Undone/)).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'I can help' })).toBeEnabled();
    expect(screen.queryByText('You')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'I can help' }));
    expect(await screen.findByRole('button', { name: 'You are helping' })).toBeInTheDocument();
  });

  it('offers the answer buttons only to people who came to join, on asks by others', async () => {
    const open = async (who: typeof owner, id: string, start?: 'idea' | 'join') => {
      localStorage.setItem(
        'begin-local',
        JSON.stringify({
          state: { extras: start ? { [who.user.id]: { start } } : {} },
          version: 1,
        }),
      );
      const view = renderScreen(<OpenCalls />, {
        ...who,
        path: '/app/open-calls',
        url: `/app/open-calls?ask=${id}`,
      });
      const detail = within(await screen.findByRole('article'));
      // The device's onboarding choice and the profile load after the first render.
      await waitFor(() => {
        expect(view.queryClient.isFetching()).toBe(0);
      });
      const names = ['I can help', 'You are helping', 'See the venture', 'Talk about it'];
      const shown = [...detail.queryAllByRole('button'), ...detail.queryAllByRole('link')]
        .map((el) => el.textContent)
        .filter((text) => names.includes(text));
      const manage = detail.queryByRole('button', { name: 'Close this ask' }) !== null;
      view.unmount();
      return { shown, manage };
    };

    try {
      // Your own ask: nothing to answer, whichever way you started. You can still manage it.
      expect(await open(owner, askId, 'idea')).toEqual({ shown: [], manage: true });
      expect(await open(owner, askId, 'join')).toEqual({ shown: [], manage: true });

      const venture = (await fetchVentures(member.api))[0]!;
      const ask = { description: '', skills: [], hours: null, role: 'teammate', gets: '' };
      const own = await createAsk(member.api, venture, { ...ask, title: 'Record the demo' });
      expect(await open(member, own, 'join')).toEqual({ shown: [], manage: true });

      // Someone else's ask: only for people who came to join a team.
      expect((await open(owner, own, 'idea')).shown).toEqual([]);
      expect((await open(owner, own, 'join')).shown).toEqual([
        'I can help',
        'See the venture',
        'Talk about it',
      ]);

      // Dev already took this one, so undoing it stays possible.
      expect((await open(member, askId, 'idea')).shown).toEqual(['You are helping']);
    } finally {
      localStorage.clear();
    }
  });

  it('offers to start a venture when there are no asks', async () => {
    const fresh = await signUp('Fresh Student');
    renderScreen(<OpenCalls />, { ...fresh, path: '/app/open-calls' });
    expect(await screen.findByText('No open calls yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Start a venture/ })).toHaveAttribute(
      'href',
      '/app/ventures/new',
    );
  });

  it('takes the time each week as typed text when posting an ask', async () => {
    const user = userEvent.setup();
    const poster = await signUp('Isha Rao');
    await createVenture(poster.api, {
      name: 'Notes bot',
      oneLine: 'Class notes, sorted',
      problem: '',
      idea: '',
      topics: [],
      stageIndex: 0,
    });
    renderScreen(
      <>
        <OpenCalls />
        <PostAskDialog />
      </>,
      { ...poster, path: '/app/open-calls' },
    );
    await user.click((await screen.findAllByRole('button', { name: 'Post an ask' }))[0]!);
    await user.type(await screen.findByLabelText(/What do you need/), 'Write the onboarding');
    const hours = screen.getByRole('textbox', { name: 'Time each week' });
    expect(hours).toHaveValue('');
    expect(hours).toHaveAttribute('placeholder', '3 hrs');

    await user.type(hours, 'lots');
    await user.click(screen.getByRole('button', { name: 'Post the ask' }));
    expect(screen.getByText('Write whole hours from 1 to 60, like 3.')).toBeInTheDocument();

    await user.clear(hours);
    await user.type(hours, '7 hrs{Enter}');
    await user.type(screen.getByLabelText(/What do you need/), '{Enter}');
    await user.type(screen.getByLabelText('What they get'), 'Credit{Enter}');
    // Enter never posts the ask; only the button does.
    expect(screen.getByRole('button', { name: 'Post the ask' })).toBeEnabled();
    expect((await fetchVentures(poster.api))[0]?.asks).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Post the ask' }));
    expect(
      await screen.findByRole('heading', { name: 'Write the onboarding' }),
    ).toBeInTheDocument();
    expect(screen.getByText('About 7 hours')).toBeInTheDocument();
  });

  it('shows an error with a retry when the API is unreachable', async () => {
    const down = backend.anonymous();
    renderScreen(<OpenCalls />, { api: down, user: owner.user, path: '/app/open-calls' });
    expect(await screen.findByText(/session ended/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Try again/i })).toBeInTheDocument();
  });
});

describe('Saved asks', () => {
  it('shows what you saved in Today under Saved in Settings, until you remove it', async () => {
    const user = userEvent.setup();
    const saver = await signUp('Saver One');
    await createVenture(saver.api, {
      name: 'Bench',
      oneLine: 'Lab benches',
      problem: '',
      idea: '',
      topics: [],
      stageIndex: 0,
    });
    const venture = (await fetchVentures(saver.api))[0]!;
    const ask = { description: '', skills: [], hours: 2, role: 'teammate', gets: '' };
    const firstId = await createAsk(saver.api, venture, { ...ask, title: 'Solder sensors' });
    const secondId = await createAsk(saver.api, venture, { ...ask, title: 'Write the guide' });

    const openSettings = () => renderScreen(<Settings />, { ...saver, path: '/app/settings' });
    const empty = openSettings();
    expect(await screen.findByText(/Nothing saved yet/)).toBeInTheDocument();
    empty.unmount();

    const today = renderScreen(<Today greeting="Hello" day="Monday" />, {
      ...saver,
      path: '/app/today',
    });
    const card = async (text: RegExp) => (await screen.findByText(text)).closest('article')!;
    await user.click(
      within(await card(/help to solder sensors/)).getByRole('button', { name: 'Save' }),
    );
    expect(await screen.findByText(/Find it in Settings/)).toBeInTheDocument();
    await user.click(
      within(await card(/help to write the guide/)).getByRole('button', { name: 'Save' }),
    );
    today.unmount();

    const settings = openSettings();
    const section = await screen.findByRole('region', { name: 'Saved' });
    const links = await within(section).findAllByRole('link');
    expect(links.map((l) => l.getAttribute('href'))).toEqual([
      `/app/open-calls?ask=${secondId}`,
      `/app/open-calls?ask=${firstId}`,
    ]);
    await user.click(
      within(section).getByRole('button', { name: 'Remove Write the guide from saved' }),
    );
    expect(within(section).queryByText('Write the guide')).not.toBeInTheDocument();
    settings.unmount();

    // A closed ask stays in Saved, but no longer links anywhere.
    await closeAsk(saver.api, firstId);
    openSettings();
    expect(await screen.findByText('Bench · Closed')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Solder sensors/ })).not.toBeInTheDocument();
  });
});

describe('People', () => {
  it("ranks Today's five from real profiles and switches to the campus map", async () => {
    const user = userEvent.setup();
    renderScreen(<People />, { ...owner, path: '/app/people' });
    const five = await screen.findByRole('region', { name: /five/i });
    expect(await within(five).findByText('Dev Patel')).toBeInTheDocument();
    expect(within(five).queryByText('Meera Iyer')).not.toBeInTheDocument();
    expect(await within(five).findByText(/Dev can help with motion design/)).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'Campus map' }));
    expect(await screen.findByText(/not where they are right now/)).toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'Buildings' })).toBeInTheDocument();
  });
});
