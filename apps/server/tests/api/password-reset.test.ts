// First on purpose: it sets up Zod for OpenAPI before the service loads any schema.
import { createTestHarness, extractCookie, testEnv, type TestHarness } from '../helpers/app';
import { account, session, user as userTable, verification } from '@begin/db';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { EmailMessage } from '../../src/lib/email';
import { AppError } from '../../src/lib/errors';
import {
  requestReset,
  resetPassword,
} from '../../src/modules/password-reset/password-reset.service';

const ASK = '/api/v1/password-reset';
const CONFIRM = `${ASK}/confirm`;
const SECRET = testEnv.BETTER_AUTH_SECRET!;
const OLD = 'correct-horse-battery';
const NEW = 'a-brand-new-password';

const outbox: EmailMessage[] = [];
let failing = false;
const sendEmail = (message: EmailMessage) => {
  if (failing) return Promise.reject(new AppError('EMAIL_NOT_SENT', 'Not sent', 502));
  outbox.push(message);
  return Promise.resolve();
};
const lastCode = () => /\d{8}/.exec(outbox.at(-1)?.text ?? '')![0];
const otherThan = (code: string) => (code === '00000000' ? '11111111' : '00000000');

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

const post = (path: string, body: unknown) => h.json(path, { method: 'POST', body });
const ask = (email: string) => post(ASK, { email });
const confirm = (email: string, code: string, password = NEW) =>
  post(CONFIRM, { email, code, password });
const logIn = (email: string, password: string) =>
  h.request('/api/auth/sign-in/email', { method: 'POST', body: { email, password } });
const meStatus = async (cookie: string) => (await h.request('/api/v1/users/me', { cookie })).status;

describe('choosing a new password with a code', () => {
  it('emails a code, then only the new password works and old sessions are over', async () => {
    const user = await h.signUp();
    const elsewhere = extractCookie(await logIn(user.email, OLD));
    const asked = await ask(` ${user.email.toUpperCase()} `);
    expect(asked.status).toBe(200);
    expect(asked.body.data).toEqual({ resendIn: 60 });
    expect(outbox.map((m) => m.to)).toEqual([user.email]);
    // Phones show the subject while they are locked.
    expect(outbox[0]!.subject).not.toMatch(/\d/);
    expect(outbox[0]!.html).toContain(lastCode());

    const code = lastCode();
    const done = await confirm(user.email, code);
    expect(done.body).toMatchObject({ success: true, data: { reset: true } });
    expect(await meStatus(user.cookie)).toBe(401);
    expect(await meStatus(elsewhere)).toBe(401);
    expect((await logIn(user.email, OLD)).status).toBe(401);
    const back = await logIn(user.email, NEW);
    expect(back.status).toBe(200);
    // The code proved that the address is theirs, so it isn't asked for again.
    const people = await h.request('/api/v1/people', { cookie: extractCookie(back) });
    expect(people.status).toBe(200);
    // It works once.
    expect((await confirm(user.email, code, 'another-password')).status).toBe(400);
  });

  it('leaves everybody else alone', async () => {
    const [a, b] = [await h.signUp(), await h.signUp()];
    await ask(a.email);
    expect((await confirm(b.email, lastCode())).status).toBe(400);
    await confirm(a.email, lastCode());
    expect(await meStatus(b.cookie)).toBe(200);
    expect((await logIn(b.email, OLD)).status).toBe(200);
  });

  it('gives a password to people who joined with Google', async () => {
    const user = await h.signUp();
    await h.db.update(account).set({ providerId: 'google' }).where(eq(account.userId, user.id));
    await ask(user.email);
    expect((await confirm(user.email, lastCode())).status).toBe(200);
    expect((await logIn(user.email, NEW)).status).toBe(200);
    const providers = await h.db.select().from(account).where(eq(account.userId, user.id));
    expect(providers.map((p) => p.providerId).sort()).toEqual(['credential', 'google']);
  });

  it('checks the new password and the code before anything else', async () => {
    const user = await h.signUp();
    await ask(user.email);
    const { status, body } = await post(CONFIRM, { email: 'x', code: '123456', password: 'short' });
    expect(status).toBe(400);
    expect(body.error.details).toEqual([
      { path: 'email', message: 'Enter a valid email address' },
      { path: 'code', message: 'Enter the 8 digits from the email' },
      { path: 'password', message: 'Use at least 8 characters' },
    ]);
    expect((await confirm(user.email, lastCode())).status).toBe(200);
  });
});

describe('an address without an account', () => {
  it('gets the same answers but no email, and nothing is created', async () => {
    const { email: known } = await h.signUp();
    const unknown = 'nobody@example.com';
    const answers = async (email: string) => {
      const first = await ask(email);
      const right = outbox.length ? lastCode() : '12345678';
      const wrong = await confirm(email, otherThan(right));
      const again = await ask(email);
      return [first, wrong, again].map(({ status, body }) => ({
        status,
        message: body.error?.message as string | undefined,
        waits: typeof body.data?.resendIn,
      }));
    };
    const forUnknown = await answers(unknown);
    expect(outbox).toEqual([]);
    expect(await answers(known)).toEqual(forUnknown);
    expect(forUnknown[1]!.message).toBe("That code isn't right. 4 tries left.");
    expect(outbox).toHaveLength(1);
    expect(await h.db.select().from(userTable).where(eq(userTable.email, unknown))).toEqual([]);
  });

  it('is not written down, and neither is any code', async () => {
    const user = await h.signUp();
    await ask('someone.else@example.com');
    await ask(user.email);
    const rows = JSON.stringify(await h.db.select().from(verification));
    expect(rows).not.toContain('someone.else');
    expect(rows).not.toContain(lastCode());
  });
});

describe('limits', () => {
  it('sends one email when asked many times at once', async () => {
    const user = await h.signUp();
    const answers = await Promise.all(Array.from({ length: 5 }, () => ask(user.email)));
    expect(answers.every((a) => a.status === 200)).toBe(true);
    expect(outbox).toHaveLength(1);
  });

  it('stops accepting a code after five wrong tries, even sent all at once', async () => {
    const user = await h.signUp();
    await ask(user.email);
    const code = lastCode();
    await Promise.all(Array.from({ length: 5 }, () => confirm(user.email, otherThan(code))));
    const { status, body } = await confirm(user.email, code);
    expect(status).toBe(400);
    expect(body.error.message).toBe('Too many wrong codes. Send a new one.');
    expect((await logIn(user.email, OLD)).status).toBe(200);
  });

  it('allows five emails an hour, and codes last ten minutes', async () => {
    const { email } = await h.signUp();
    const start = Date.now();
    const at = (minute: number) =>
      requestReset(h.db, SECRET, sendEmail, email, start + minute * 60_000);
    for (const minute of [0, 1, 2, 3, 4]) expect(await at(minute)).toEqual({ resendIn: 60 });
    expect(await at(10)).toEqual({ resendIn: 50 * 60 });
    expect(outbox).toHaveLength(5);
    const input = { email, code: lastCode(), password: NEW };
    const hash = (password: string) => Promise.resolve(password);
    await expect(resetPassword(h.db, SECRET, hash, input, start + 14 * 60_000)).rejects.toThrow(
      'That code has expired. Send a new one.',
    );
  });

  it('counts requests per IP address, like logging in', async () => {
    const seen: string[] = [];
    const limit = ({ key }: { key: string }) => {
      seen.push(key);
      return Promise.resolve({ success: false });
    };
    const limited = await createTestHarness(
      { ...testEnv, AUTH_RATE_LIMITER: { limit } },
      sendEmail,
    );
    try {
      for (const path of [ASK, CONFIRM]) {
        const res = await limited.json(path, {
          method: 'POST',
          headers: { 'cf-connecting-ip': '203.0.113.7' },
          body: {},
        });
        expect(res.status).toBe(429);
      }
      expect(seen).toEqual([`203.0.113.7:${ASK}`, `203.0.113.7:${CONFIRM}`]);
    } finally {
      limited.cleanup();
    }
  });
});

it('changes nothing when part of the reset fails', async () => {
  const user = await h.signUp();
  await ask(user.email);
  const input = { email: user.email, code: lastCode(), password: NEW };
  const broken = () => Promise.resolve({ not: 'text' } as unknown as string);
  await expect(resetPassword(h.db, SECRET, broken, input)).rejects.toThrow();
  expect(await h.db.select().from(session).where(eq(session.userId, user.id))).toHaveLength(1);
  const [row] = await h.db
    .select()
    .from(account)
    .where(and(eq(account.userId, user.id), eq(account.providerId, 'credential')));
  expect(row!.password).toBeTruthy();
  // The code still works.
  expect((await confirm(user.email, input.code)).status).toBe(200);
});

it('says so when the email could not be sent, and lets them try again at once', async () => {
  const user = await h.signUp();
  failing = true;
  expect((await ask(user.email)).body.error.code).toBe('EMAIL_NOT_SENT');
  failing = false;
  expect((await ask(user.email)).status).toBe(200);
  expect(outbox).toHaveLength(1);
});

it('is refused while email is not set up, and from other websites', async () => {
  const off = await createTestHarness();
  try {
    const body = { email: 'a@example.com' };
    const { status, body: answer } = await off.json(ASK, { method: 'POST', body });
    expect(status).toBe(409);
    expect(answer.error.message).toBe("Password reset isn't set up on this server");
    const headers = { origin: 'https://evil.example' };
    expect((await off.json(ASK, { method: 'POST', body, headers })).status).toBe(403);
  } finally {
    off.cleanup();
  }
});
