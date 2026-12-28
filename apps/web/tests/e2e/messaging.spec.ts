import { expect, test, type Browser, type Page } from '@playwright/test';
import { signUpWithPage } from './support/helpers';

/**
 * Two people in two separate browser contexts (separate cookies, separate sockets) talk in
 * real time through the real API and its WebSocket hub. No page is reloaded after the
 * initial navigation: every change arrives live.
 */

async function person(browser: Browser, name: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('/');
  await signUpWithPage(page, name);
  const me = await page.request.get('/api/v1/users/me');
  expect(me.ok()).toBeTruthy();
  const { data } = (await me.json()) as { data: { id: string } };
  return { context, page, id: data.id, name };
}

const thread = (page: Page) => page.getByRole('list', { name: /Messages with/ });

type Person = Awaited<ReturnType<typeof person>>;

/** Connects two people, so their chat is an ordinary conversation rather than a request. */
async function connect(a: Person, b: Person) {
  const sent = await a.page.request.post('/api/v1/connections', { data: { userId: b.id } });
  expect(sent.ok()).toBeTruthy();
  const { data } = (await sent.json()) as { data: { id: string } };
  const accepted = await b.page.request.post(`/api/v1/connections/${data.id}/accept`);
  expect(accepted.ok()).toBeTruthy();
}

test('two people chat live: send, receive, reply, typing, receipts and reconnect', async ({
  browser,
}) => {
  const alice = await person(browser, 'Alice Live');
  const bob = await person(browser, 'Bob Live');
  await connect(alice, bob);

  // Bob waits on his (empty) Messages page.
  await bob.page.goto('/app/messages');
  await expect(bob.page.getByText('No conversations yet')).toBeVisible();

  // Alice opens a new chat with Bob from a profile link. Until she writes, nothing exists.
  await alice.page.goto(`/app/messages?with=${bob.id}`);
  await expect(alice.page.getByRole('heading', { name: 'Bob Live' })).toBeVisible();
  const before = await alice.page.request.get('/api/v1/conversations');
  expect(((await before.json()) as { data: unknown[] }).data).toHaveLength(0);

  // Alice sends; it appears on her side immediately, and she sees that Bob is there.
  const aliceBox = alice.page.getByRole('textbox', { name: 'Write a message' });
  await aliceBox.fill('Hi Bob, want to build something?');
  await alice.page.getByRole('button', { name: 'Send' }).click();
  await expect(thread(alice.page).getByText('Hi Bob, want to build something?')).toBeVisible();
  await expect(alice.page.getByText('Online', { exact: true })).toBeVisible();
  await expect(aliceBox).toBeFocused();

  // Bob's list picks the new conversation up live, with an unread count.
  const bobItem = bob.page.getByRole('button', { name: /Alice Live.*1 unread/ });
  await expect(bobItem).toBeVisible();
  await bobItem.click();
  await expect(thread(bob.page).getByText('Hi Bob, want to build something?')).toBeVisible();

  // Opening it marks it read; Alice sees the receipt.
  await expect(alice.page.getByText(/· Read/)).toBeVisible();

  // Bob types: Alice sees the indicator. Then he replies: Alice receives it.
  const bobBox = bob.page.getByRole('textbox', { name: 'Write a message' });
  await bobBox.pressSequentially('Sure');
  await expect(alice.page.getByText('Bob is typing…')).toBeVisible();
  await bobBox.pressSequentially(', count me in!');
  await bobBox.press('Enter');
  await expect(thread(alice.page).getByText('Sure, count me in!')).toBeVisible();
  await expect(alice.page.getByText('Bob is typing…')).toBeHidden();

  // Bob loses his network. Alice keeps writing.
  await bob.context.setOffline(true);
  await expect(bob.page.getByRole('status')).toContainText(/offline|Reconnecting/i);
  await expect(alice.page.getByText('Offline', { exact: true })).toBeVisible({ timeout: 15_000 });
  await aliceBox.fill('Sent while you were away');
  await alice.page.getByRole('button', { name: 'Send' }).click();
  await expect(thread(alice.page).getByText('Sent while you were away')).toBeVisible();

  // Bob comes back: the socket reconnects and the missed message syncs, without a reload.
  await bob.context.setOffline(false);
  await expect(thread(bob.page).getByText('Sent while you were away')).toBeVisible({
    timeout: 15_000,
  });
  await expect(alice.page.getByText('Online', { exact: true })).toBeVisible();

  // History survives a full reload too (it is in the database, not the browser).
  await bob.page.reload();
  await expect(thread(bob.page).getByText('Hi Bob, want to build something?')).toBeVisible();
  await expect(thread(bob.page).getByText('Sure, count me in!')).toBeVisible();

  await alice.context.close();
  await bob.context.close();
});

test('a sender edits and deletes a message, and the other side updates live', async ({
  browser,
}) => {
  const alice = await person(browser, 'Alice Edit');
  const bob = await person(browser, 'Bob Edit');
  await connect(alice, bob);
  await alice.page.goto(`/app/messages?with=${bob.id}`);
  const box = alice.page.getByRole('textbox', { name: 'Write a message' });
  await expect(box).toBeEnabled();
  await box.fill('Meet at 5?');
  await alice.page.getByRole('button', { name: 'Send' }).click();
  await expect(thread(alice.page).getByText('Meet at 5?')).toBeVisible();

  await bob.page.goto('/app/messages');
  await bob.page.getByRole('button', { name: /Alice Edit/ }).click();
  await expect(thread(bob.page).getByText('Meet at 5?')).toBeVisible();

  await thread(alice.page).getByRole('button', { name: 'Edit' }).click();
  const edit = alice.page.getByRole('textbox', { name: 'Edit message' });
  await edit.fill('Meet at 6?');
  await alice.page.getByRole('button', { name: 'Save' }).click();
  await expect(thread(bob.page).getByText('Meet at 6?')).toBeVisible();
  await expect(thread(bob.page).getByText(/edited/)).toBeVisible();

  await thread(alice.page).getByRole('button', { name: 'Delete' }).click();
  await thread(alice.page).getByRole('button', { name: 'Confirm delete' }).click();
  await expect(thread(bob.page).getByText('Message deleted')).toBeVisible();
  await expect(thread(bob.page).getByText('Meet at 6?')).toBeHidden();

  await alice.context.close();
  await bob.context.close();
});

test('a stranger sends one message as a request; accepting moves it to Direct', async ({
  browser,
}) => {
  const asha = await person(browser, 'Asha Request');
  const ravi = await person(browser, 'Ravi Request');

  // Asha isn't connected with Ravi: one message goes out, and the chat moves to Requests.
  await asha.page.goto(`/app/messages?with=${ravi.id}`);
  await expect(asha.page.getByText(/your first message goes as a request/)).toBeVisible();
  await asha.page.getByRole('textbox', { name: 'Write a message' }).fill('Hi Ravi, can I help?');
  await asha.page.getByRole('button', { name: 'Send' }).click();
  await expect(asha.page.getByText(/Message request sent/)).toBeVisible();
  await expect(asha.page).toHaveURL(/tab=requests/);
  await expect(asha.page.getByRole('textbox', { name: 'Write a message' })).toHaveCount(0);

  // Ravi finds it under Requests, not Direct messages, and accepts.
  await ravi.page.goto('/app/messages');
  await expect(ravi.page.getByText('No conversations yet')).toBeVisible();
  await ravi.page.getByRole('radio', { name: 'Requests (1)' }).click();
  await ravi.page.getByRole('button', { name: /Asha Request/ }).click();
  await expect(thread(ravi.page).getByText('Hi Ravi, can I help?')).toBeVisible();
  await ravi.page.getByRole('button', { name: 'Accept' }).click();

  // Now in Direct messages for both: Ravi replies and Asha sees it live.
  const raviBox = ravi.page.getByRole('textbox', { name: 'Write a message' });
  await expect(raviBox).toBeEnabled();
  await expect(ravi.page).not.toHaveURL(/tab=requests/);
  await raviBox.fill('Yes please!');
  await ravi.page.getByRole('button', { name: 'Send' }).click();
  await expect(thread(asha.page).getByText('Yes please!')).toBeVisible();
  await expect(asha.page.getByRole('textbox', { name: 'Write a message' })).toBeEnabled();

  await asha.context.close();
  await ravi.context.close();
});

test('the whole chat scrolls, with the name and the composer pinned', async ({ browser }) => {
  const alice = await person(browser, 'Alice Scroll');
  const bob = await person(browser, 'Bob Scroll');
  await connect(alice, bob);
  await alice.page.goto(`/app/messages?with=${bob.id}`);
  const box = alice.page.getByRole('textbox', { name: 'Write a message' });
  // Opening a chat glides the page to it, until the whole card is well clear of the floating nav.
  const chat = alice.page.getByRole('region', { name: 'Bob Scroll' });
  const nav = alice.page.getByRole('navigation', { name: 'Main' });
  await expect
    .poll(async () => {
      const [open, pill] = [await chat.boundingBox(), await nav.boundingBox()];
      return open && pill ? pill.y - (open.y + open.height) : -1;
    })
    .toBeGreaterThanOrEqual(20);
  const lines = Array.from({ length: 40 }, (_, i) => `Line ${i + 1}`).join('\n');
  for (const text of [`First\n${lines}`, 'The newest message']) {
    await box.fill(text);
    await alice.page.getByRole('button', { name: 'Send' }).click();
    await expect(box).toHaveValue('');
  }
  const name = chat.getByRole('heading', { name: 'Bob Scroll' });
  const newest = thread(alice.page).getByText('The newest message');
  const top = () => chat.evaluate((el) => el.scrollTop);
  await expect(newest).toBeInViewport();

  // The wheel over the name, then over the composer, moves the messages.
  await name.hover();
  await alice.page.mouse.wheel(0, -300);
  await expect(newest).not.toBeInViewport();
  let after = await top();
  await expect
    .poll(async () => {
      const before = after;
      after = await top();
      return after - before;
    })
    .toBe(0);
  // Going to the composer to type leaves the older messages where they are.
  await box.click();
  await box.pressSequentially('hm');
  expect(await top()).toBe(after);
  await alice.page.mouse.wheel(0, -200);
  await expect.poll(top).toBeLessThan(after);
  await expect(name).toBeInViewport();
  await expect(box).toBeVisible();
  // Nothing shows past the pinned name or composer: they reach the card's edges.
  const gaps = await chat.evaluate((el) => {
    const card = el.getBoundingClientRect();
    const first = el.firstElementChild?.getBoundingClientRect();
    const last = el.lastElementChild?.getBoundingClientRect();
    return [(first?.top ?? 0) - card.top, card.bottom - (last?.bottom ?? 0)];
  });
  expect(Math.max(...gaps)).toBeLessThanOrEqual(2);

  // Back at the end, a composer that grows does not cover the newest message.
  await alice.page.mouse.wheel(0, 5000);
  await expect(newest).toBeInViewport();
  await box.fill('one\ntwo\nthree\nfour\nfive');
  await expect
    .poll(async () => {
      const message = await newest.boundingBox();
      const composer = await box.boundingBox();
      return message && composer ? composer.y - (message.y + message.height) : -1;
    })
    .toBeGreaterThan(0);

  await alice.context.close();
  await bob.context.close();
});
