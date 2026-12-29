/** @vitest-environment jsdom */
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppShell } from '~/app/layouts/AppShell';
import { Search } from '~/features/search/Search';
import { EMPTY_DRAFT, saveProfile, type ProfileDraft } from '~/features/profile/api';
import type { ApiClient } from '~/lib/api';
import { personHover } from '~/lib/person-hover';
import { startBackend, type Backend } from './support/backend';
import { renderScreen, type ScreenUser } from './support/render';

/** The profile card on names and pictures, inside the real app shell and against the real API. */

interface Member {
  user: ScreenUser;
  api: ApiClient;
}

let backend: Backend;
let asha: Member;
let dev: Member;
let ravi: Member;

async function member(name: string, extra: Partial<ProfileDraft> = {}): Promise<Member> {
  const { user, api } = await backend.user(name);
  const screenUser = { id: user.id, name: user.name, email: user.email };
  await saveProfile(api, { ...EMPTY_DRAFT, name, ...extra }, { user: screenUser, profile: null });
  return { user: screenUser, api };
}

beforeAll(async () => {
  backend = await startBackend();
  asha = await member('Asha Rao');
  dev = await member('Dev Patel', {
    about: 'Motion and brand.',
    skills: ['figma', 'motion', 'illustration', 'branding', 'video', 'copy'],
  });
  ravi = await member('Ravi Shah', { isPublic: false });
});

afterAll(() => {
  backend.cleanup();
});

const onClick = vi.fn();

function names() {
  onClick.mockClear();
  return renderScreen(
    <AppShell user={asha.user}>
      <button type="button" onClick={onClick}>
        <span {...personHover(dev.user.id)}>dev</span>
      </button>
      <span {...personHover(ravi.user.id)}>ravi</span>
      <span {...personHover(asha.user.id)}>me</span>
      <p>somewhere else</p>
    </AppShell>,
    { ...asha, path: '/app/x' },
  );
}

const card = (name = "Dev Patel's profile") => screen.findByRole('group', { name });
const noCard = () => {
  expect(screen.queryByRole('group', { name: /profile/i })).not.toBeInTheDocument();
};
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

describe('profile card', () => {
  it('shows who they are, stays open under the mouse, and closes after it leaves', async () => {
    const user = userEvent.setup();
    names();
    await user.hover(await screen.findByText('dev'));
    noCard(); // not at once: the mouse may only be passing
    const shown = await card();
    expect(within(shown).getByText('Motion and brand.')).toBeInTheDocument();
    expect(within(shown).getByText('figma')).toBeInTheDocument();
    expect(within(shown).getByText('+2')).toBeInTheDocument();
    expect(within(shown).getByRole('link', { name: 'Message' })).toHaveAttribute(
      'href',
      `/app/messages?with=${dev.user.id}`,
    );

    await user.hover(shown);
    await pause(400);
    expect(shown).toBeInTheDocument();
    await user.hover(screen.getByText('somewhere else'));
    await waitFor(noCard);
  });

  it('opens the full profile', async () => {
    const user = userEvent.setup();
    names();
    await user.hover(await screen.findByText('dev'));
    await user.click(within(await card()).getByRole('button', { name: 'View profile' }));
    expect(await screen.findByRole('dialog', { name: "Dev Patel's page" })).toBeInTheDocument();
    noCard();
  });

  it('does not open when passing over a name, clicking it, or touching it', async () => {
    const user = userEvent.setup();
    names();
    const dev = await screen.findByText('dev');
    await user.hover(dev);
    await user.hover(screen.getByText('somewhere else'));
    await pause(500);
    noCard();

    await user.click(dev);
    expect(onClick).toHaveBeenCalledOnce();
    await pause(500);
    noCard();

    await user.hover(screen.getByText('somewhere else'));
    fireEvent.pointerOver(dev, { pointerType: 'touch' });
    await pause(500);
    noCard();
  });

  it('closes on Escape and when the page scrolls, and can be opened again', async () => {
    const user = userEvent.setup();
    names();
    const dev = await screen.findByText('dev');
    await user.hover(dev);
    await card();
    await user.keyboard('{Escape}');
    noCard();

    await user.hover(screen.getByText('somewhere else'));
    await user.hover(dev);
    await card();
    fireEvent.scroll(document);
    noCard();
  });

  it('says so when a profile is hidden, and offers no message to yourself', async () => {
    const user = userEvent.setup();
    names();
    await user.hover(await screen.findByText('ravi'));
    expect(await screen.findByText('This profile isn’t available.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Message' })).not.toBeInTheDocument();

    await user.hover(screen.getByText('me'));
    const mine = await card("Asha Rao's profile");
    expect(within(mine).queryByRole('link', { name: 'Message' })).not.toBeInTheDocument();
  });

  it('works on a real screen: names in search results', async () => {
    const user = userEvent.setup();
    renderScreen(
      <AppShell user={asha.user}>
        <Search q="Dev" />
      </AppShell>,
      { ...asha, path: '/app/search', url: '/app/search?q=Dev' },
    );
    await user.hover(await screen.findByText('Dev Patel'));
    await card();
  });
});
