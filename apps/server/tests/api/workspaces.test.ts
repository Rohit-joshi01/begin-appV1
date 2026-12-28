import { workspace } from '@begin/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestHarness, type TestHarness, type TestUser } from '../helpers/app';
import { addMember, createWorkspace, MISSING_ID } from '../helpers/fixtures';

let h: TestHarness;
let owner: TestUser;
let member: TestUser;
let outsider: TestUser;

beforeAll(async () => {
  h = await createTestHarness();
  owner = await h.signUp({ name: 'Owner' });
  member = await h.signUp({ name: 'Member' });
  outsider = await h.signUp({ name: 'Outsider' });
});
afterAll(() => {
  h.cleanup();
});

describe('POST /workspaces', () => {
  it('creates a workspace with a derived slug and makes the creator owner', async () => {
    const { status, body } = await h.json('/api/v1/workspaces', {
      method: 'POST',
      cookie: owner.cookie,
      body: { name: 'Rocket Labs!', description: 'We build rockets' },
    });
    expect(status).toBe(201);
    expect(body).toMatchObject({
      success: true,
      meta: null,
      data: {
        name: 'Rocket Labs!',
        slug: 'rocket-labs',
        description: 'We build rockets',
        createdById: owner.id,
        role: 'owner',
      },
    });
  });

  it('creates one when the same request arrives several times', async () => {
    const twin = await h.signUp({ name: 'Twin' });
    const start = (name: string) =>
      h.json('/api/v1/workspaces', { method: 'POST', cookie: twin.cookie, body: { name } });
    const atOnce = await Promise.all(Array.from({ length: 5 }, () => start('Double Click')));
    expect(atOnce.map((r) => r.status).sort()).toEqual([201, 409, 409, 409, 409]);
    const refused = atOnce.find((r) => r.status === 409);
    expect(refused?.body.error.message).toBe(
      'You already started a venture with this name a moment ago.',
    );
    const mine = await h.json('/api/v1/workspaces', { cookie: twin.cookie });
    expect(mine.body.data).toHaveLength(1);

    // Another name, another person, or a minute later: a new venture as usual.
    expect((await start('Something Else')).status).toBe(201);
    const other = await h.json('/api/v1/workspaces', {
      method: 'POST',
      cookie: outsider.cookie,
      body: { name: 'Double Click' },
    });
    expect(other.status).toBe(201);
    await h.db
      .update(workspace)
      .set({ createdAt: new Date(Date.now() - 61_000) })
      .where(eq(workspace.createdById, twin.id));
    expect((await start('Double Click')).status).toBe(201);
  });

  it('makes a derived slug unique when it is already taken', async () => {
    const a = await h.json('/api/v1/workspaces', {
      method: 'POST',
      cookie: owner.cookie,
      body: { name: 'Same Name' },
    });
    const b = await h.json('/api/v1/workspaces', {
      method: 'POST',
      cookie: member.cookie,
      body: { name: 'Same Name' },
    });
    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    expect(b.body.data.slug).not.toBe(a.body.data.slug);
    expect(b.body.data.slug).toMatch(/^same-name-[a-z0-9]{6}$/);
  });

  it('returns 409 for an explicitly requested slug that is taken', async () => {
    await h.json('/api/v1/workspaces', {
      method: 'POST',
      cookie: owner.cookie,
      body: { name: 'One', slug: 'taken-slug' },
    });
    const { status, body } = await h.json('/api/v1/workspaces', {
      method: 'POST',
      cookie: member.cookie,
      body: { name: 'Two', slug: 'taken-slug' },
    });
    expect(status).toBe(409);
    expect(body.error).toEqual({
      code: 'CONFLICT',
      message: 'A workspace with this slug already exists',
    });
  });

  it('returns VALIDATION_ERROR with details for an invalid body', async () => {
    const { status, body } = await h.json('/api/v1/workspaces', {
      method: 'POST',
      cookie: owner.cookie,
      body: { name: '', slug: 'Bad Slug' },
    });
    expect(status).toBe(400);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('VALIDATION_ERROR');
    const paths = body.error.details.map((d: { path: string }) => d.path);
    expect(paths).toEqual(expect.arrayContaining(['name', 'slug']));
  });

  it('returns VALIDATION_ERROR for a missing body field', async () => {
    const { status, body } = await h.json('/api/v1/workspaces', {
      method: 'POST',
      cookie: owner.cookie,
      body: {},
    });
    expect(status).toBe(400);
    expect(body.error.details).toEqual([{ path: 'name', message: expect.any(String) }]);
  });

  it('returns VALIDATION_ERROR for malformed JSON', async () => {
    const { status, body } = await h.json('/api/v1/workspaces', {
      method: 'POST',
      cookie: owner.cookie,
      body: '{"name": ',
    });
    expect(status).toBe(400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });

  it('requires authentication', async () => {
    const { status, body } = await h.json('/api/v1/workspaces', {
      method: 'POST',
      body: { name: 'Nope' },
    });
    expect(status).toBe(401);
    expect(body.error.code).toBe('UNAUTHORIZED');
  });
});

describe('GET /workspaces', () => {
  it('lists only workspaces the caller belongs to, with pagination meta', async () => {
    const fresh = await h.signUp();
    await createWorkspace(h, fresh, 'First');
    await createWorkspace(h, fresh, 'Second');
    await createWorkspace(h, fresh, 'Third');
    await createWorkspace(h, outsider, 'Not Mine');

    const page1 = await h.json('/api/v1/workspaces?page=1&pageSize=2', { cookie: fresh.cookie });
    expect(page1.status).toBe(200);
    expect(page1.body.meta).toEqual({ page: 1, pageSize: 2, total: 3, totalPages: 2 });
    expect(page1.body.data).toHaveLength(2);

    const page2 = await h.json('/api/v1/workspaces?page=2&pageSize=2', { cookie: fresh.cookie });
    const names = [...page1.body.data, ...page2.body.data].map((w: { name: string }) => w.name);
    expect(names.sort()).toEqual(['First', 'Second', 'Third']);
  });

  it('rejects an out-of-range pageSize', async () => {
    const { status } = await h.json('/api/v1/workspaces?pageSize=500', { cookie: owner.cookie });
    expect(status).toBe(400);
  });
});

describe('GET/PATCH/DELETE /workspaces/:id', () => {
  it('lets members read, admins update and only owners delete', async () => {
    const wsId = await createWorkspace(h, owner, 'Managed');
    const admin = await h.signUp();
    await addMember(h, owner, wsId, admin, 'admin');
    await addMember(h, owner, wsId, member, 'member');

    const read = await h.json(`/api/v1/workspaces/${wsId}`, { cookie: member.cookie });
    expect(read.status).toBe(200);
    expect(read.body.data.role).toBe('member');

    const memberUpdate = await h.json(`/api/v1/workspaces/${wsId}`, {
      method: 'PATCH',
      cookie: member.cookie,
      body: { name: 'Hijacked' },
    });
    expect(memberUpdate.status).toBe(403);
    expect(memberUpdate.body.error.code).toBe('FORBIDDEN');

    const adminUpdate = await h.json(`/api/v1/workspaces/${wsId}`, {
      method: 'PATCH',
      cookie: admin.cookie,
      body: { name: 'Renamed', description: null },
    });
    expect(adminUpdate.status).toBe(200);
    expect(adminUpdate.body.data).toMatchObject({ name: 'Renamed', description: null });

    const adminDelete = await h.json(`/api/v1/workspaces/${wsId}`, {
      method: 'DELETE',
      cookie: admin.cookie,
    });
    expect(adminDelete.status).toBe(403);

    const ownerDelete = await h.json(`/api/v1/workspaces/${wsId}`, {
      method: 'DELETE',
      cookie: owner.cookie,
    });
    expect(ownerDelete.status).toBe(200);
    expect(ownerDelete.body.data).toEqual({ deleted: true });

    const after = await h.json(`/api/v1/workspaces/${wsId}`, { cookie: owner.cookie });
    expect(after.status).toBe(404);
  });

  it('rejects an empty PATCH body', async () => {
    const wsId = await createWorkspace(h, owner);
    const { status, body } = await h.json(`/api/v1/workspaces/${wsId}`, {
      method: 'PATCH',
      cookie: owner.cookie,
      body: {},
    });
    expect(status).toBe(400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 404 (not 403) to non-members so workspace ids cannot be probed', async () => {
    const wsId = await createWorkspace(h, owner, 'Secret');
    for (const [method, body] of [
      ['GET', undefined],
      ['PATCH', { name: 'x' }],
      ['DELETE', undefined],
    ] as const) {
      const res = await h.json(`/api/v1/workspaces/${wsId}`, {
        method,
        body,
        cookie: outsider.cookie,
      });
      expect(res.status).toBe(404);
      expect(res.body.error).toEqual({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Workspace not found',
      });
    }
  });

  it('returns 404 for a workspace that does not exist and 400 for a malformed id', async () => {
    expect(
      (await h.json(`/api/v1/workspaces/${MISSING_ID}`, { cookie: owner.cookie })).status,
    ).toBe(404);
    const bad = await h.json('/api/v1/workspaces/not-a-uuid', { cookie: owner.cookie });
    expect(bad.status).toBe(400);
    expect(bad.body.error.details[0].path).toBe('workspaceId');
  });
});
