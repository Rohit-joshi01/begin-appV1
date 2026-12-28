import { account, session, user } from '@begin/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestHarness, extractCookie, type TestHarness } from '../helpers/app';

let h: TestHarness;
beforeAll(async () => {
  h = await createTestHarness();
});
afterAll(() => {
  h.cleanup();
});

const PASSWORD = 'correct-horse-battery';

describe('registration', () => {
  it('creates a user, a credential account and a session cookie', async () => {
    const res = await h.request('/api/auth/sign-up/email', {
      method: 'POST',
      body: { email: 'Ada@Example.com', name: 'Ada', password: PASSWORD },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { user: { id: string; email: string } };
    expect(body.user.email).toBe('ada@example.com');

    const setCookie = res.headers.getSetCookie().join('\n');
    expect(setCookie).toMatch(/better-auth\.session_token=/);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);

    const [stored] = await h.db.select().from(account).where(eq(account.userId, body.user.id));
    expect(stored?.providerId).toBe('credential');
    // The password is stored only as a hash.
    expect(stored?.password).toBeTruthy();
    expect(stored?.password).not.toContain(PASSWORD);
  });

  it('rejects a duplicate email', async () => {
    await h.signUp({ email: 'dup@example.com' });
    const res = await h.request('/api/auth/sign-up/email', {
      method: 'POST',
      body: { email: 'dup@example.com', name: 'Dup', password: PASSWORD },
    });
    expect(res.status).toBe(422);
  });

  it('rejects a password shorter than 8 characters', async () => {
    const res = await h.request('/api/auth/sign-up/email', {
      method: 'POST',
      body: { email: 'short@example.com', name: 'Short', password: 'abc' },
    });
    expect(res.status).toBe(400);
    const rows = await h.db.select().from(user).where(eq(user.email, 'short@example.com'));
    expect(rows).toHaveLength(0);
  });
});

describe('login', () => {
  it('signs in with valid credentials and the session grants API access', async () => {
    const created = await h.signUp({ email: 'login@example.com' });
    const res = await h.request('/api/auth/sign-in/email', {
      method: 'POST',
      body: { email: 'login@example.com', password: PASSWORD },
    });
    expect(res.status).toBe(200);
    const cookie = extractCookie(res);

    const me = await h.json('/api/v1/users/me', { cookie });
    expect(me.status).toBe(200);
    expect(me.body.data).toMatchObject({ id: created.id, email: 'login@example.com' });
  });

  it('rejects a wrong password', async () => {
    await h.signUp({ email: 'wrongpw@example.com' });
    const res = await h.request('/api/auth/sign-in/email', {
      method: 'POST',
      body: { email: 'wrongpw@example.com', password: 'not-the-password' },
    });
    expect(res.status).toBe(401);
    expect(res.headers.getSetCookie()).toHaveLength(0);
  });

  it('rejects an unknown email with the same status as a wrong password', async () => {
    const res = await h.request('/api/auth/sign-in/email', {
      method: 'POST',
      body: { email: 'nobody@example.com', password: PASSWORD },
    });
    expect(res.status).toBe(401);
  });
});

describe('sessions and protected routes', () => {
  it('returns 401 without a session', async () => {
    const { status, body } = await h.json('/api/v1/users/me');
    expect(status).toBe(401);
    expect(body).toEqual({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
    });
  });

  it('returns 401 for a forged session cookie', async () => {
    const { status, body } = await h.json('/api/v1/users/me', {
      cookie: 'better-auth.session_token=forged.token-value',
    });
    expect(status).toBe(401);
    expect(body.error.code).toBe('UNAUTHORIZED');
  });

  it('returns 401 once the session has expired', async () => {
    const u = await h.signUp();
    await h.db
      .update(session)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(session.userId, u.id));
    const { status } = await h.json('/api/v1/users/me', { cookie: u.cookie });
    expect(status).toBe(401);
  });

  it('exposes the current session through Better Auth', async () => {
    const u = await h.signUp();
    const { status, body } = await h.json('/api/auth/get-session', { cookie: u.cookie });
    expect(status).toBe(200);
    expect(body.user.id).toBe(u.id);
  });
});

describe('session tokens', () => {
  it('stay in the cookie and out of every JSON answer', async () => {
    const email = 'token@example.com';
    const signUp = await h.request('/api/auth/sign-up/email', {
      method: 'POST',
      body: { email, name: 'Token', password: PASSWORD },
    });
    const signIn = await h.request('/api/auth/sign-in/email', {
      method: 'POST',
      body: { email, password: PASSWORD },
    });
    for (const res of [signUp, signIn]) {
      expect(res.status).toBe(200);
      expect(res.headers.getSetCookie().join()).toMatch(/better-auth\.session_token=/);
      const body = (await res.json()) as Record<string, unknown>;
      expect(body).toHaveProperty('user');
      expect(body).not.toHaveProperty('token');
    }

    const cookie = extractCookie(signIn);
    const current = await h.json('/api/auth/get-session', { cookie });
    expect(current.body.session.id).toBeTruthy();
    expect(current.body.session).not.toHaveProperty('token');

    const all = await h.json('/api/auth/list-sessions', { cookie });
    expect(all.body).toHaveLength(2);
    for (const item of all.body) expect(item).not.toHaveProperty('token');

    const stored = await h.db.select({ token: session.token }).from(session);
    const everything = JSON.stringify([current.body, all.body]);
    for (const { token } of stored) expect(everything).not.toContain(token);
  });

  it('leaves a signed-out answer as it was', async () => {
    const { status, body } = await h.json('/api/auth/get-session');
    expect(status).toBe(200);
    expect(body).toBeNull();
  });
});

describe('logout', () => {
  it('revokes the session so the cookie no longer authenticates', async () => {
    const u = await h.signUp();
    expect((await h.json('/api/v1/users/me', { cookie: u.cookie })).status).toBe(200);

    const res = await h.request('/api/auth/sign-out', { method: 'POST', cookie: u.cookie });
    expect(res.status).toBe(200);

    const sessions = await h.db.select().from(session).where(eq(session.userId, u.id));
    expect(sessions).toHaveLength(0);
    expect((await h.json('/api/v1/users/me', { cookie: u.cookie })).status).toBe(401);
  });
});

describe('OAuth configuration', () => {
  it('does not offer Google sign-in when credentials are not configured', async () => {
    const res = await h.request('/api/auth/sign-in/social', {
      method: 'POST',
      body: { provider: 'google', callbackURL: '/' },
    });
    expect(res.status).toBe(404);
  });

  it('returns a Google authorization URL when credentials are configured', async () => {
    const withGoogle = await createTestHarness({
      ...h.env,
      GOOGLE_CLIENT_ID: 'test-client-id',
      GOOGLE_CLIENT_SECRET: 'test-client-secret',
    });
    try {
      const { status, body } = await withGoogle.json('/api/auth/sign-in/social', {
        method: 'POST',
        body: { provider: 'google', callbackURL: '/' },
      });
      expect(status).toBe(200);
      const url = new URL(body.url as string);
      expect(url.hostname).toBe('accounts.google.com');
      expect(url.searchParams.get('client_id')).toBe('test-client-id');
      expect(url.searchParams.get('redirect_uri')).toBe(
        'http://localhost:8787/api/auth/callback/google',
      );
    } finally {
      withGoogle.cleanup();
    }
  });

  it('returns a GitHub authorization URL when credentials are configured', async () => {
    const withGithub = await createTestHarness({
      ...h.env,
      GITHUB_CLIENT_ID: 'gh-client-id',
      GITHUB_CLIENT_SECRET: 'gh-client-secret',
    });
    try {
      const { status, body } = await withGithub.json('/api/auth/sign-in/social', {
        method: 'POST',
        body: { provider: 'github', callbackURL: '/' },
      });
      expect(status).toBe(200);
      expect(new URL(body.url as string).hostname).toBe('github.com');
    } finally {
      withGithub.cleanup();
    }
  });
});

describe('rate limiting', () => {
  it('returns 429 when the Workers rate limiter rejects a sign-in attempt', async () => {
    const limited = await createTestHarness({
      ...h.env,
      AUTH_RATE_LIMITER: { limit: () => Promise.resolve({ success: false }) },
    });
    try {
      const { status, body } = await limited.json('/api/auth/sign-in/email', {
        method: 'POST',
        body: { email: 'x@example.com', password: PASSWORD },
      });
      expect(status).toBe(429);
      expect(body.error.code).toBe('RATE_LIMITED');
    } finally {
      limited.cleanup();
    }
  });

  it('keys the limiter by client IP and path', async () => {
    const keys: string[] = [];
    const tracked = await createTestHarness({
      ...h.env,
      AUTH_RATE_LIMITER: {
        limit: ({ key }) => {
          keys.push(key);
          return Promise.resolve({ success: true });
        },
      },
    });
    try {
      await tracked.request('/api/auth/sign-in/email', {
        method: 'POST',
        body: { email: 'x@example.com', password: PASSWORD },
        headers: { 'cf-connecting-ip': '203.0.113.9' },
      });
      expect(keys).toEqual(['203.0.113.9:/api/auth/sign-in/email']);
    } finally {
      tracked.cleanup();
    }
  });
});
