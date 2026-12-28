/** @vitest-environment jsdom */
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '~/app/layouts/AppShell';
import {
  fetchDiscoverPage,
  fetchDiscoveryPreferences,
  requestConnection,
  updateDiscoveryPreferences,
} from '~/features/people/discovery';
import { openDirectConversation } from '~/features/messages/conversations';
import { EMPTY_DRAFT, saveProfile } from '~/features/profile/api';
import { Settings } from '~/features/settings/Settings';
import { Today } from '~/features/today/Today';
import type { ApiClient } from '~/lib/api';
import { qk } from '~/lib/query-keys';
import { startBackend, type Backend } from './support/backend';
import { messagingService } from '../../../server/src/modules/messaging';
import { renderScreen, type ScreenUser } from './support/render';

/** Intro requests and desktop alerts, through the real screens and the real API. */

interface Member {
  user: ScreenUser;
  api: ApiClient;
}

let backend: Backend;
let asha: Member;
let dev: Member;

async function member(name: string): Promise<Member> {
  const { user, api } = await backend.user(name);
  const screenUser = { id: user.id, name: user.name, email: user.email };
  await saveProfile(
    api,
    { ...EMPTY_DRAFT, name, skills: ['figma'] },
    { user: screenUser, profile: null },
  );
  return { user: screenUser, api };
}

beforeAll(async () => {
  backend = await startBackend();
  asha = await member('Asha Rao');
  dev = await member('Dev Patel');
});

afterAll(() => {
  backend.cleanup();
});

const shell = (who: Member, children: React.ReactNode = null) =>
  renderScreen(<AppShell user={who.user}>{children}</AppShell>, { ...who, path: '/app/x' });

describe('Allow intro requests', () => {
  it('is saved to the account, and takes Say hello away for everyone else', async () => {
    const user = userEvent.setup();
    const settings = renderScreen(<Settings />, { ...dev, path: '/app/settings' });
    const toggle = await screen.findByRole('switch', { name: 'Allow intro requests' });
    await waitFor(() => {
      expect(toggle).toBeEnabled();
    });
    expect(toggle).toBeChecked();
    await user.click(toggle);
    await waitFor(() => {
      expect(toggle).toBeEnabled();
    });
    expect(toggle).not.toBeChecked();
    expect((await fetchDiscoveryPreferences(dev.api)).allowIntros).toBe(false);
    settings.unmount();

    shell(asha, <Today greeting="Hello" day="Monday" />);
    expect(await screen.findByRole('link', { name: 'Message Dev Patel' })).toHaveAttribute(
      'href',
      `/app/messages?with=${dev.user.id}`,
    );
    expect(screen.queryByRole('button', { name: /Say hello to Dev/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Can help with/ }));
    const page = await screen.findByRole('dialog', { name: "Dev Patel's page" });
    expect(
      await within(page).findByText('Dev isn’t taking intro requests right now.'),
    ).toBeInTheDocument();
    expect(within(page).queryByRole('button', { name: /Say hello/ })).not.toBeInTheDocument();
    await updateDiscoveryPreferences(dev.api, { allowIntros: true });
  });

  it('counts a new request on the Requests badge and on Today', async () => {
    const lee = await member('Lee Shah');
    await requestConnection(asha.api, lee.user.id, 'Hi Lee');
    shell(lee, <Today greeting="Hello" day="Monday" />);
    expect(await screen.findByText('1 waiting')).toBeInTheDocument();
  });

  it('shows someone who had opted out of discovery again once they show their page', async () => {
    const user = userEvent.setup();
    const mia = await member('Mia Khan');
    await updateDiscoveryPreferences(mia.api, { discoverable: false });
    const names = async () =>
      (await fetchDiscoverPage(asha.api, { scope: 'everywhere', limit: '50' }, null)).items.map(
        (p) => p.name,
      );
    expect(await names()).not.toContain('Mia Khan');
    renderScreen(<Settings />, { ...mia, path: '/app/settings' });
    const show = await screen.findByRole('switch', { name: 'Show my page on campus' });
    await user.click(show);
    await waitFor(() => {
      expect(show).toBeEnabled();
      expect(show).not.toBeChecked();
    });
    await user.click(show);
    await waitFor(async () => {
      expect(await names()).toContain('Mia Khan');
    });
  });
});

describe('Desktop alerts', () => {
  let shown: { body: string; click: () => void }[];
  let refuses: boolean;

  class FakeNotification {
    static permission = 'granted';
    static requestPermission = () => Promise.resolve('granted');
    onclick: (() => void) | null = null;
    close = () => undefined;
    constructor(_title: string, options: { body: string }) {
      if (refuses) throw new TypeError('Illegal constructor');
      shown.push({ body: options.body, click: () => this.onclick?.() });
    }
  }

  const background = (on: boolean) => {
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(on);
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(on ? 'hidden' : 'visible');
    vi.spyOn(document, 'hasFocus').mockReturnValue(!on);
    document.dispatchEvent(new Event('visibilitychange'));
  };
  const turnOn = (who: Member) => {
    localStorage.setItem(
      'begin-local',
      JSON.stringify({ state: { extras: { [who.user.id]: { desktopAlerts: true } } }, version: 1 }),
    );
  };

  beforeEach(() => {
    shown = [];
    refuses = false;
    vi.stubGlobal('Notification', FakeNotification);
    vi.spyOn(window, 'focus').mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
    document.dispatchEvent(new Event('visibilitychange'));
  });

  it('shows a request that arrives while the tab is in the background, and opens it', async () => {
    const ira = await member('Ira Sen');
    turnOn(ira);
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const { router, queryClient } = shell(ira);
    await waitFor(() => {
      expect(queryClient.getQueryData(qk.notifications)).toEqual([]);
    });
    act(() => {
      background(true);
    });
    await requestConnection(asha.api, ira.user.id, 'Hi Ira');
    // Only the regular check runs: nothing here refetches by hand.
    await act(() => vi.advanceTimersByTimeAsync(61_000));
    await waitFor(() => {
      expect(shown.map((s) => s.body)).toEqual(['Asha Rao wants to connect']);
    });
    act(() => {
      shown[0]?.click();
    });
    expect(router.state.location.pathname).toBe('/app/requests');
  });

  it('shows new messages, once each, and stays quiet while you are looking at Begin', async () => {
    const noor = await member('Noor Ali');
    turnOn(noor);
    const { queryClient } = shell(noor);
    await waitFor(() => {
      expect(queryClient.getQueryData(qk.conversationRequests)).toBeDefined();
      expect(queryClient.getQueryData(qk.conversations)).toBeDefined();
    });
    const { id } = await openDirectConversation(asha.api, noor.user.id);
    act(() => {
      background(true);
    });
    await messagingService.sendMessage(backend.harness.db, asha.user.id, {
      conversationId: id,
      clientMessageId: 'c_12345678',
      content: 'Hi',
    });
    const refetch = () => act(() => queryClient.refetchQueries({ queryKey: qk.conversations }));
    await refetch();
    await refetch();
    await waitFor(() => {
      expect(shown.map((s) => s.body)).toEqual(['Asha Rao wants to message you']);
    });

    background(false);
    await requestConnection(dev.api, noor.user.id);
    await act(() => queryClient.refetchQueries({ queryKey: qk.notifications }));
    expect(await screen.findByRole('link', { name: /Updates.*1/ })).toBeInTheDocument();
    expect(shown.map((s) => s.body)).toEqual(['Asha Rao wants to message you']);
    // It was on screen already, so it does not pop up later either.
    background(true);
    await act(() => queryClient.refetchQueries({ queryKey: qk.notifications }));
    expect(shown.map((s) => s.body)).toEqual(['Asha Rao wants to message you']);
  });

  it('proves itself when switched on, and says so when the browser cannot', async () => {
    const user = userEvent.setup();
    renderScreen(<Settings />, { ...asha, path: '/app/settings' });
    const toggle = await screen.findByRole('switch', { name: 'Desktop alerts' });
    refuses = true;
    await user.click(toggle);
    expect(await screen.findByText('This browser cannot show desktop alerts.')).toBeInTheDocument();
    expect(toggle).not.toBeChecked();
    refuses = false;
    await user.click(toggle);
    await waitFor(() => {
      expect(toggle).toBeChecked();
    });
    expect(shown.map((s) => s.body)).toEqual([
      'Alerts are on. New requests and messages show up here.',
    ]);
  });
});
