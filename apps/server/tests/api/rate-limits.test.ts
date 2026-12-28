import { afterEach, describe, expect, it } from 'vitest';
import { createTestHarness, type TestHarness, type TestUser } from '../helpers/app';

let h: TestHarness | undefined;
afterEach(() => {
  h?.cleanup();
  h = undefined;
});

const BASE_ENV = {
  TURSO_DATABASE_URL: 'libsql://unused-in-tests.turso.io',
  BETTER_AUTH_SECRET: 'test-secret-that-is-at-least-32-characters-long',
  BETTER_AUTH_URL: 'http://localhost:8787',
  CORS_ORIGINS: 'http://localhost:5173',
};

/** Allows `max` requests per key, like the Workers binding, and remembers the keys. */
function limiter(max: number) {
  const counts = new Map<string, number>();
  return {
    counts,
    limit: ({ key }: { key: string }) => {
      const n = (counts.get(key) ?? 0) + 1;
      counts.set(key, n);
      return Promise.resolve({ success: n <= max });
    },
  };
}

const post = (app: TestHarness, user: TestUser, path: string, body: Record<string, unknown>) =>
  app.json(path, { method: 'POST', cookie: user.cookie, body });

describe('per-user API limits', () => {
  it('limits writes per route group, and leaves reading alone', async () => {
    const writes = limiter(2);
    h = await createTestHarness({ ...BASE_ENV, WRITE_RATE_LIMITER: writes });
    const me = await h.signUp();
    const other = await h.signUp();
    const statuses: number[] = [];
    let workspaceId = '';
    for (const name of ['One', 'Two', 'Three']) {
      const res = await post(h, me, '/api/v1/workspaces', { name });
      statuses.push(res.status);
      if (res.status === 201) workspaceId = res.body.data.id as string;
      else expect(res.body.error.code).toBe('RATE_LIMITED');
    }
    expect(statuses).toEqual([201, 201, 429]);
    // Projects are made under /workspaces/{id}, so they count towards the same group.
    const project = await post(h, me, `/api/v1/workspaces/${workspaceId}/projects`, { name: 'P' });
    expect(project.status).toBe(429);
    expect((await h.request('/api/v1/workspaces', { cookie: me.cookie })).status).toBe(200);
    expect((await post(h, other, '/api/v1/workspaces', { name: 'One' })).status).toBe(201);
    expect([...writes.counts.keys()]).toEqual([`${me.id}:workspaces`, `${other.id}:workspaces`]);
  });

  it('limits everything one user asks for, together', async () => {
    const all = limiter(3);
    h = await createTestHarness({ ...BASE_ENV, API_RATE_LIMITER: all });
    const me = await h.signUp();
    const statuses: number[] = [];
    for (const path of ['users/me', 'workspaces', 'notifications', 'people']) {
      statuses.push((await h.request(`/api/v1/${path}`, { cookie: me.cookie })).status);
    }
    expect(statuses).toEqual([200, 200, 200, 429]);
    // Requests without a session never reach the limiter; the health check stays open.
    expect((await h.request('/api/v1/users/me')).status).toBe(401);
    expect((await h.request('/api/v1/health')).status).toBe(200);
    expect([...all.counts.keys()]).toEqual([me.id]);
  });

  it('counts the people list as discovery', async () => {
    const discovery = limiter(1);
    h = await createTestHarness({ ...BASE_ENV, DISCOVERY_RATE_LIMITER: discovery });
    const me = await h.signUp();
    expect((await h.request('/api/v1/people', { cookie: me.cookie })).status).toBe(200);
    expect((await h.request('/api/v1/people?page=2', { cookie: me.cookie })).status).toBe(429);
  });
});
