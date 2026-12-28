/** @vitest-environment jsdom */
/**
 * The Messages screen against the real API (in-process, isolated database) for REST data,
 * with the browser WebSocket replaced by a socket the test drives, so live server events can
 * be delivered deterministically. Real end-to-end sockets are covered by the server's
 * realtime-ws tests and the Playwright two-browser test.
 */
import { conversation } from '@begin/db';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { Messages } from '~/features/messages/Messages';
import { openDirectConversation } from '~/features/messages/conversations';
import { acceptConnection, blockPerson, requestConnection } from '~/features/people/discovery';
import { EMPTY_DRAFT, saveProfile } from '~/features/profile/api';
import { messagingService } from '../../../server/src/modules/messaging';
import { startBackend, type Backend } from './support/backend';
import { renderScreen } from './support/render';

class ServerSocket {
  static all: ServerSocket[] = [];
  readyState = 0;
  sent: { type: string; ref?: string; data?: Record<string, unknown> }[] = [];
  onopen: ((e: unknown) => void) | null = null;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onclose: ((e: { code: number }) => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  constructor(public url: string) {
    ServerSocket.all.push(this);
    queueMicrotask(() => {
      this.readyState = 1;
      this.onopen?.({});
    });
  }
  send(data: string) {
    this.sent.push(JSON.parse(data) as ServerSocket['sent'][number]);
  }
  close() {
    this.readyState = 3;
  }
  push(event: unknown) {
    this.onmessage?.({ data: JSON.stringify(event) });
  }
  drop() {
    this.readyState = 3;
    this.onclose?.({ code: 1006 });
  }
}

let backend: Backend;
let alice: Awaited<ReturnType<Backend['user']>>;
let bob: Awaited<ReturnType<Backend['user']>>;
let conversationId: string;

beforeAll(async () => {
  backend = await startBackend();
  alice = await backend.user('Alice Realtime');
  bob = await backend.user('Bob Realtime');
  for (const p of [alice, bob]) {
    await saveProfile(
      p.api,
      { ...EMPTY_DRAFT, name: p.user.name },
      { user: p.user, profile: null },
    );
  }
  // Connected, so theirs is an ordinary conversation (strangers start with a message request).
  const asked = await requestConnection(alice.api, bob.user.id);
  await acceptConnection(bob.api, asked.id);
  conversationId = (await openDirectConversation(alice.api, bob.user.id)).id;
  await messagingService.sendMessage(backend.harness.db, bob.user.id, {
    conversationId,
    clientMessageId: 'seed-message-1',
    content: 'Hey Alice, got a minute?',
  });
});
afterAll(() => {
  backend.cleanup();
});
afterEach(() => {
  ServerSocket.all = [];
  vi.unstubAllGlobals();
});

async function person(name: string) {
  const who = await backend.user(name);
  await saveProfile(
    who.api,
    { ...EMPTY_DRAFT, name: who.user.name },
    { user: who.user, profile: null },
  );
  return who;
}

const conversationCount = async () =>
  (await backend.harness.db.select({ id: conversation.id }).from(conversation)).length;

function renderAsAlice(url = '/app/messages') {
  return renderAs(alice, url);
}

function renderAs(who: typeof alice, url: string) {
  vi.stubGlobal('WebSocket', ServerSocket);
  return renderScreen(<Messages />, {
    api: who.api,
    user: { id: who.user.id, name: who.user.name, email: who.user.email },
    path: '/app/messages',
    url,
    realtimeUrl: 'ws://realtime.test/api/v1/realtime',
  });
}

const socket = () => {
  const s = ServerSocket.all.at(-1);
  if (!s) throw new Error('no socket opened');
  return s;
};

describe('Direct messages', () => {
  it('lists conversations with preview, unread count and live presence', async () => {
    renderAsAlice();
    const item = await screen.findByRole('button', { name: /Bob Realtime, 1 unread/ });
    expect(within(item).getByText('Hey Alice, got a minute?')).toBeInTheDocument();
    await waitFor(() => {
      expect(socket().sent.some((e) => e.type === 'presence:subscribe')).toBe(true);
    });
    socket().push({ type: 'presence:online', data: { userId: bob.user.id } });
    expect(
      await screen.findByRole('button', { name: /Bob Realtime, online, 1 unread/ }),
    ).toBeInTheDocument();
  });

  it('opens a chat, marks it read, sends optimistically and reconciles with the server', async () => {
    const user = userEvent.setup();
    renderAsAlice(`/app/messages?c=${conversationId}`);
    expect(await screen.findByText('Hey Alice, got a minute?')).toBeInTheDocument();
    await waitFor(() => {
      expect(socket().sent.map((e) => e.type)).toEqual(
        expect.arrayContaining(['conversation:join', 'message:read']),
      );
    });

    const box = screen.getByRole('textbox', { name: 'Write a message' });
    // Enter with nothing written does nothing; Shift+Enter is a new line.
    await user.type(box, '{Enter}');
    expect(box).toHaveValue('');
    await user.type(box, 'Line one{Shift>}{Enter}{/Shift}line two');
    expect(box).toHaveValue('Line one\nline two');
    // Enter that only confirms a word in an input method does not send.
    fireEvent.keyDown(box, { key: 'Enter', isComposing: true });
    expect(socket().sent.some((e) => e.type === 'message:send')).toBe(false);
    expect(socket().sent.some((e) => e.type === 'typing:start')).toBe(true);
    await user.type(box, '{Enter}');
    expect(box).toHaveValue('');
    expect(box).toHaveFocus();
    expect(socket().sent.filter((e) => e.type === 'message:send')).toHaveLength(1);

    const sent = socket().sent.find((e) => e.type === 'message:send');
    expect(sent?.data).toMatchObject({ conversationId, content: 'Line one\nline two' });
    const clientMessageId = String(sent?.data?.clientMessageId);
    expect(await screen.findByText('Sending…')).toBeInTheDocument();

    // The server stores it and echoes it back: the pending bubble becomes the real one.
    const at = new Date().toISOString();
    socket().push({
      type: 'message:created',
      data: {
        message: {
          id: crypto.randomUUID(),
          conversationId,
          senderId: alice.user.id,
          content: 'Line one\nline two',
          messageType: 'text',
          clientMessageId,
          createdAt: at,
          updatedAt: at,
          editedAt: null,
          deletedAt: null,
        },
      },
    });
    await waitFor(() => {
      expect(screen.queryByText('Sending…')).not.toBeInTheDocument();
    });
    expect(
      screen.getAllByText((_, el) => el?.textContent === 'Line one\nline two').length,
    ).toBeGreaterThan(0);
  });

  it('shows typing, live replies and the reconnecting state', async () => {
    renderAsAlice(`/app/messages?c=${conversationId}`);
    await screen.findByText('Hey Alice, got a minute?');
    await waitFor(() => {
      expect(socket().readyState).toBe(1);
    });

    socket().push({
      type: 'typing:started',
      data: {
        conversationId,
        userId: bob.user.id,
        expiresAt: new Date(Date.now() + 5000).toISOString(),
      },
    });
    expect(await screen.findByText('Bob is typing…')).toBeInTheDocument();

    const at = new Date(Date.now() + 1000).toISOString();
    socket().push({
      type: 'message:created',
      data: {
        message: {
          id: crypto.randomUUID(),
          conversationId,
          senderId: bob.user.id,
          content: 'Just pushed the fix',
          messageType: 'text',
          clientMessageId: 'bob-live-1',
          createdAt: at,
          updatedAt: at,
          editedAt: null,
          deletedAt: null,
        },
      },
    });
    expect(await screen.findByText('Just pushed the fix')).toBeInTheDocument();
    expect(screen.queryByText('Bob is typing…')).not.toBeInTheDocument();

    socket().drop();
    expect(await screen.findByRole('status')).toHaveTextContent(/Reconnecting/);
  });

  it('marks a message that the server rejected as failed, with retry', async () => {
    const user = userEvent.setup();
    renderAsAlice(`/app/messages?c=${conversationId}`);
    const box = await screen.findByRole('textbox', { name: 'Write a message' });
    await waitFor(() => {
      expect(socket().readyState).toBe(1);
    });
    await user.type(box, 'This one fails');
    await user.click(screen.getByRole('button', { name: 'Send' }));
    const sent = socket().sent.find((e) => e.type === 'message:send');
    socket().push({
      type: 'error',
      data: {
        code: 'RATE_LIMITED',
        message: 'You are sending messages too quickly',
        ref: sent?.ref,
      },
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You are sending messages too quickly',
    );
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    const resends = socket().sent.filter((e) => e.type === 'message:send');
    expect(resends).toHaveLength(2);
    // The retry reuses the same clientMessageId, so the server cannot store it twice.
    expect(resends[1]?.data?.clientMessageId).toBe(resends[0]?.data?.clientMessageId);
  });

  it('shows a new chat from a profile link (?with=) without creating anything', async () => {
    const carol = await backend.user('Carol Realtime');
    await saveProfile(
      carol.api,
      { ...EMPTY_DRAFT, name: carol.user.name },
      { user: carol.user, profile: null },
    );
    const before = await conversationCount();
    const { router } = renderAsAlice(`/app/messages?with=${carol.user.id}`);
    expect(await screen.findByRole('heading', { name: 'Carol Realtime' })).toBeInTheDocument();
    expect(screen.getByText('No messages yet. Say hello.')).toBeInTheDocument();
    // Not connected: the first message will be a request.
    expect(screen.getByText(/your first message goes as a request/)).toBeInTheDocument();
    // The list stays beside it, and leaving the chat leaves nothing behind.
    await userEvent.click(screen.getByRole('button', { name: /Bob Realtime/ }));
    expect(await screen.findByRole('heading', { name: 'Bob Realtime' })).toBeInTheDocument();
    expect(new URLSearchParams(router.state.location.search).get('with')).toBeNull();
    expect(await conversationCount()).toBe(before);
  });

  it('opens the chat you already have from a profile link', async () => {
    const { router } = renderAsAlice(`/app/messages?with=${bob.user.id}`);
    expect((await screen.findAllByText('Hey Alice, got a minute?')).length).toBeGreaterThan(0);
    await waitFor(() => {
      expect(new URLSearchParams(router.state.location.search).get('c')).toBe(conversationId);
    });
  });

  it('starts a chat with someone you are connected with by sending the first message', async () => {
    const user = userEvent.setup();
    const finn = await person('Finn Realtime');
    const asked = await requestConnection(finn.api, alice.user.id);
    await acceptConnection(alice.api, asked.id);
    const { router } = renderAs(finn, `/app/messages?with=${alice.user.id}`);
    const box = await screen.findByLabelText('Write a message');
    expect(screen.queryByText(/goes as a request/)).not.toBeInTheDocument();
    await user.type(box, 'Hi Alice{Enter}');
    expect(await screen.findByText('Sending…')).toBeInTheDocument();
    const id = new URLSearchParams(router.state.location.search).get('c');
    expect(id).toBeTruthy();
    const sent = socket().sent.filter((e) => e.type === 'message:send');
    expect(sent).toHaveLength(1);
    expect(sent[0]?.data).toMatchObject({ conversationId: id, content: 'Hi Alice' });
    // Ready for the next message without a click.
    expect(screen.getByLabelText('Write a message')).toHaveFocus();
    expect(screen.getByLabelText('Write a message')).toHaveValue('');
  });

  it('keeps what you wrote when the chat could not be started', async () => {
    const user = userEvent.setup();
    const gwen = await person('Gwen Realtime');
    renderAsAlice(`/app/messages?with=${gwen.user.id}`);
    const box = await screen.findByLabelText('Write a message');
    await blockPerson(gwen.api, alice.user.id);
    await user.type(box, 'Hi Gwen{Enter}');
    expect(await screen.findByText("Couldn't send your message")).toBeInTheDocument();
    expect(box).toHaveValue('Hi Gwen');
    expect(socket().sent.some((e) => e.type === 'message:send')).toBe(false);
  });

  it('sends one message as a request, then waits for an answer', async () => {
    const user = userEvent.setup();
    const dave = await backend.user('Dave Realtime');
    await saveProfile(
      dave.api,
      { ...EMPTY_DRAFT, name: dave.user.name },
      { user: dave.user, profile: null },
    );
    const { router } = renderAs(dave, `/app/messages?with=${alice.user.id}`);
    await screen.findByText(/your first message goes as a request/);
    await user.type(screen.getByLabelText('Write a message'), 'Hi Alice, loved your venture!');
    await user.click(screen.getByRole('button', { name: 'Send' }));
    expect(
      await screen.findByText(/Message request sent. You can send more once Alice accepts./),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Write a message')).not.toBeInTheDocument();
    // Not connected: it now waits under Requests.
    const params = new URLSearchParams(router.state.location.search);
    expect(params.get('tab')).toBe('requests');
    expect(params.get('c')).toBeTruthy();
  });

  it('lets the recipient accept a request, which moves it to Direct messages', async () => {
    const user = userEvent.setup();
    const erin = await backend.user('Erin Realtime');
    await saveProfile(
      erin.api,
      { ...EMPTY_DRAFT, name: erin.user.name },
      { user: erin.user, profile: null },
    );
    const request = await openDirectConversation(erin.api, alice.user.id);
    await messagingService.sendMessage(backend.harness.db, erin.user.id, {
      conversationId: request.id,
      clientMessageId: 'request-message-1',
      content: 'Could I join your venture?',
    });

    const { router } = renderAsAlice('/app/messages');
    await user.click(await screen.findByRole('radio', { name: /^Requests \(\d+\)$/ }));
    await user.click(await screen.findByRole('button', { name: /Erin Realtime/ }));
    expect(await screen.findByText(/Erin wants to message you/)).toBeInTheDocument();
    expect(screen.getAllByText('Could I join your venture?').length).toBeGreaterThan(0);
    expect(screen.queryByLabelText('Write a message')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Accept' }));
    expect(await screen.findByLabelText('Write a message')).toBeInTheDocument();
    await waitFor(() => {
      expect(new URLSearchParams(router.state.location.search).get('tab')).toBeNull();
    });
    expect(new URLSearchParams(router.state.location.search).get('c')).toBe(request.id);
  });
});
