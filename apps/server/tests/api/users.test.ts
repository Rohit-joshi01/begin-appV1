import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestHarness, type TestHarness, type TestUser } from '../helpers/app';
import { MISSING_ID } from '../helpers/fixtures';

let h: TestHarness;
let alice: TestUser;
let bob: TestUser;

beforeAll(async () => {
  h = await createTestHarness();
  alice = await h.signUp({ name: 'Alice' });
  bob = await h.signUp({ name: 'Bob' });
});
afterAll(() => {
  h.cleanup();
});

describe('users', () => {
  it('GET /users/me returns the full current user', async () => {
    const { status, body } = await h.json('/api/v1/users/me', { cookie: alice.cookie });
    expect(status).toBe(200);
    expect(body.data).toMatchObject({
      id: alice.id,
      name: 'Alice',
      email: alice.email,
      emailVerified: false,
      image: null,
    });
  });

  it('PATCH /users/me updates name and image', async () => {
    const { status, body } = await h.json('/api/v1/users/me', {
      method: 'PATCH',
      cookie: alice.cookie,
      body: { name: '  Alice Smith ', image: 'https://cdn.example.com/a.png' },
    });
    expect(status).toBe(200);
    expect(body.data).toMatchObject({
      name: 'Alice Smith',
      image: 'https://cdn.example.com/a.png',
    });
  });

  it('PATCH /users/me ignores attempts to change email or id', async () => {
    const { body } = await h.json('/api/v1/users/me', {
      method: 'PATCH',
      cookie: alice.cookie,
      body: { name: 'Alice', email: 'evil@example.com', id: bob.id },
    });
    expect(body.data.email).toBe(alice.email);
    expect(body.data.id).toBe(alice.id);
  });

  it('PATCH /users/me rejects non-https images and empty bodies', async () => {
    for (const body of [{ image: 'javascript:alert(1)' }, { image: 'http://x.com/a.png' }, {}]) {
      const res = await h.json('/api/v1/users/me', { method: 'PATCH', cookie: alice.cookie, body });
      expect(res.status).toBe(400);
    }
  });

  it('GET /users/:id returns only public fields of another user', async () => {
    const { status, body } = await h.json(`/api/v1/users/${bob.id}`, { cookie: alice.cookie });
    expect(status).toBe(200);
    expect(Object.keys(body.data).sort()).toEqual(['createdAt', 'id', 'image', 'name']);
    expect(JSON.stringify(body)).not.toContain(bob.email);
  });

  it('GET /users/:id returns 404 for unknown ids and 400 for malformed ids', async () => {
    expect((await h.json(`/api/v1/users/${MISSING_ID}`, { cookie: alice.cookie })).status).toBe(
      404,
    );
    expect((await h.json('/api/v1/users/123', { cookie: alice.cookie })).status).toBe(400);
  });
});
