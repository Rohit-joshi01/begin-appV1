// First on purpose: it sets up Zod for OpenAPI before the service loads any schema.
import { createTestHarness, testEnv, type TestHarness, type TestUser } from '../helpers/app';
import { eq } from 'drizzle-orm';
import { user as userTable, verification } from '@begin/db';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { EmailMessage } from '../../src/lib/email';
import { AppError } from '../../src/lib/errors';
import {
  confirmCode,
  sendCode,
} from '../../src/modules/email-verification/email-verification.service';

const SEND = '/api/v1/users/me/email-verification';
const CONFIRM = `${SEND}/confirm`;
const SECRET = testEnv.BETTER_AUTH_SECRET!;

const outbox: EmailMessage[] = [];
let failing = false;
const sendEmail = (message: EmailMessage) => {
  if (failing) return Promise.reject(new AppError('EMAIL_NOT_SENT', 'Not sent', 502));
  outbox.push(message);
  return Promise.resolve();
};
const codeIn = (message: EmailMessage | undefined) => /\d{6}/.exec(message?.subject ?? '')![0];
const otherThan = (code: string) => (code === '000000' ? '111111' : '000000');

let h: TestHarness;
beforeAll(async () => {
  h = await createTestHarness(testEnv, sendEmail);
});
afterAll(() => {
  h.cleanup();
});
beforeEach(() => {
  outbox.length = 0;
  failing = false;
});

const post = (path: string, user: TestUser, body?: unknown) =>
  h.json(path, { method: 'POST', cookie: user.cookie, ...(body ? { body } : {}) });

describe('an account whose email is not confirmed', () => {
  it('can only see itself and confirm its email', async () => {
    const user = await h.signUp();
    for (const path of ['/api/v1/profiles/me', '/api/v1/people', '/api/v1/ventures']) {
      const { status, body } = await h.json(path, { cookie: user.cookie });
      expect(status, path).toBe(403);
      expect(body.error.code).toBe('EMAIL_NOT_VERIFIED');
    }
    expect((await post('/api/v1/workspaces', user, { name: 'X' })).status).toBe(403);
    expect((await h.json('/api/v1/users/me', { cookie: user.cookie })).status).toBe(200);
  });

  it('gets a code by email and is let in with it, once', async () => {
    const user = await h.signUp();
    const asked = await post(SEND, user);
    expect(asked.status).toBe(200);
    expect(asked.body.data).toEqual({ email: user.email, sent: true, resendIn: 60 });
    expect(outbox.map((m) => m.to)).toEqual([user.email]);
    const code = codeIn(outbox[0]);
    expect(JSON.stringify(asked.body)).not.toContain(code);

    const confirmed = await post(CONFIRM, user, { code });
    expect(confirmed.body).toMatchObject({ success: true, data: { verified: true } });
    expect((await h.json('/api/v1/people', { cookie: user.cookie })).status).toBe(200);
    // The code is gone, and no more are sent.
    expect(
      await h.db
        .select()
        .from(verification)
        .where(eq(verification.id, `email-code:${user.id}`)),
    ).toEqual([]);
    expect((await post(SEND, user)).status).toBe(409);
  });

  it('never stores the code itself', async () => {
    const user = await h.signUp();
    await post(SEND, user);
    const [row] = await h.db
      .select()
      .from(verification)
      .where(eq(verification.id, `email-code:${user.id}`));
    expect((JSON.parse(row!.value) as { digest: string }).digest).toMatch(/^[0-9a-f]{64}$/);
    expect(row!.value).not.toContain(`"${codeIn(outbox[0])}"`);
  });

  it("can't use someone else's code", async () => {
    const [a, b] = [await h.signUp(), await h.signUp()];
    await post(SEND, a);
    await post(SEND, b);
    const mine = codeIn(outbox[0]);
    if (mine === codeIn(outbox[1])) return; // one in a million
    expect((await post(CONFIRM, b, { code: mine })).status).toBe(400);
  });

  it('needs a session, and six digits', async () => {
    expect((await h.json(SEND, { method: 'POST' })).status).toBe(401);
    expect((await h.json(CONFIRM, { method: 'POST', body: { code: '123456' } })).status).toBe(401);
    const { status, body } = await post(CONFIRM, await h.signUp(), { code: '12345' });
    expect(status).toBe(400);
    expect(body.error.details).toEqual([
      { path: 'code', message: 'Enter the 6 digits from the email' },
    ]);
  });
});

describe('limits', () => {
  it('sends one email when asked many times at once', async () => {
    const user = await h.signUp();
    const answers = await Promise.all(Array.from({ length: 5 }, () => post(SEND, user)));
    expect(answers.map((a) => a.status)).toEqual([200, 200, 200, 200, 200]);
    expect(answers.filter((a) => a.body.data.sent)).toHaveLength(1);
    expect(outbox).toHaveLength(1);
  });

  it('stops accepting a code after five wrong tries, even sent all at once', async () => {
    const user = await h.signUp();
    await post(SEND, user);
    const code = codeIn(outbox[0]);
    const first = await post(CONFIRM, user, { code: otherThan(code) });
    expect(first.body.error.message).toBe("That code isn't right. 4 tries left.");
    await Promise.all(
      Array.from({ length: 4 }, () => post(CONFIRM, user, { code: otherThan(code) })),
    );
    const { status, body } = await post(CONFIRM, user, { code });
    expect(status).toBe(400);
    expect(body.error.message).toBe('Too many wrong codes. Send a new one.');
  });

  it('allows a code a minute and five an hour, and only the newest one works', async () => {
    const user = await h.signUp();
    const start = Date.now();
    const at = (minutes: number) =>
      sendCode(h.db, SECRET, sendEmail, user, start + minutes * 60_000);
    expect(await at(0)).toMatchObject({ sent: true });
    expect(await at(0.5)).toMatchObject({ sent: false, resendIn: 30 });
    for (const minute of [1, 2, 3, 4]) expect(await at(minute)).toMatchObject({ sent: true });
    expect(await at(10)).toMatchObject({ sent: false, resendIn: 50 * 60 });
    expect(outbox).toHaveLength(5);
    expect(await at(60)).toMatchObject({ sent: true });

    const [old, newest] = [codeIn(outbox[4]), codeIn(outbox[5])];
    const now = start + 61 * 60_000;
    if (old !== newest) await expect(confirmCode(h.db, SECRET, user, old, now)).rejects.toThrow();
    await expect(confirmCode(h.db, SECRET, user, newest, now)).resolves.toBeUndefined();
  });

  it('refuses a code after ten minutes', async () => {
    const user = await h.signUp();
    const start = Date.now();
    await sendCode(h.db, SECRET, sendEmail, user, start);
    await expect(
      confirmCode(h.db, SECRET, user, codeIn(outbox[0]), start + 10 * 60_000),
    ).rejects.toThrow('That code has expired. Send a new one.');
  });
});

it('says so when the email could not be sent, and lets them try again at once', async () => {
  const user = await h.signUp();
  failing = true;
  for (let i = 0; i < 6; i += 1) {
    const { status, body } = await post(SEND, user);
    expect(status).toBe(502);
    expect(body.error.code).toBe('EMAIL_NOT_SENT');
  }
  failing = false;
  expect((await post(SEND, user)).body.data).toMatchObject({ sent: true });
});

it('leaves people alone who arrive with a confirmed email, as from Google', async () => {
  const user = await h.signUp();
  await h.db.update(userTable).set({ emailVerified: true }).where(eq(userTable.id, user.id));
  expect((await h.json('/api/v1/people', { cookie: user.cookie })).status).toBe(200);
});

it('asks nobody to confirm while email is not set up', async () => {
  const off = await createTestHarness();
  try {
    const user = await off.signUp();
    expect((await off.json('/api/v1/people', { cookie: user.cookie })).status).toBe(200);
    const { status, body } = await off.json(SEND, { method: 'POST', cookie: user.cookie });
    expect(status).toBe(409);
    expect(body.error.message).toBe("Email verification isn't set up on this server");
  } finally {
    off.cleanup();
  }
});
