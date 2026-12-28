/**
 * The public venture directory: only what an owner or admin published, only the read-only page,
 * and nothing else about the workspace.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestHarness, type TestHarness, type TestUser } from '../helpers/app';
import {
  addMember,
  createPerson,
  createProject,
  createTask,
  createWorkspace,
  MISSING_ID,
} from '../helpers/fixtures';

let h: TestHarness;
let owner: TestUser;
let admin: TestUser;
let member: TestUser;
let outsider: TestUser;
let ws: string;
let publicId: string;
let teamOnlyId: string;
let privateId: string;

interface Listed {
  id: string;
  name: string;
}

const list = async (viewer: TestUser, query = '') => {
  const res = await h.json(`/api/v1/ventures${query}`, { cookie: viewer.cookie });
  expect(res.status).toBe(200);
  return res.body as { data: Listed[]; meta: { total: number; totalPages: number } };
};
const names = async (viewer: TestUser, query = '') =>
  (await list(viewer, query)).data.map((v) => v.name);
const get = (viewer: TestUser, id: string) =>
  h.json(`/api/v1/ventures/${id}`, { cookie: viewer.cookie });
const patch = (actor: TestUser, id: string, body: unknown) =>
  h.json(`/api/v1/projects/${id}`, { method: 'PATCH', cookie: actor.cookie, body });

beforeAll(async () => {
  h = await createTestHarness();
  owner = await createPerson(h, 'Owner');
  admin = await h.signUp({ name: 'Admin without a profile' });
  member = await createPerson(h, 'Member');
  outsider = await createPerson(h, 'Outsider');
  ws = await createWorkspace(h, owner, 'Washr team');
  await addMember(h, owner, ws, admin, 'admin');
  await addMember(h, owner, ws, member);
  publicId = await createProject(h, owner, ws, {
    name: 'Washr',
    description: 'Laundry slots for hostels',
    visibility: 'public',
  });
  teamOnlyId = await createProject(h, owner, ws, { name: 'Team only' });
  privateId = await createProject(h, owner, ws, { name: 'Secret', visibility: 'private' });
});
afterAll(() => {
  h.cleanup();
});

describe('public venture directory', () => {
  it('requires a session', async () => {
    expect((await h.json('/api/v1/ventures')).status).toBe(401);
    expect((await h.json(`/api/v1/ventures/${publicId}`)).status).toBe(401);
  });

  it('lists only public projects, to the team as well', async () => {
    for (const viewer of [outsider, owner, member]) {
      expect(await names(viewer)).toEqual(['Washr']);
    }
  });

  it('gives 404 for anything that is not public, even to the team', async () => {
    for (const id of [teamOnlyId, privateId, MISSING_ID]) {
      const res = await get(owner, id);
      expect(res.status).toBe(404);
      expect(res.body.error.message).toBe('Venture not found');
      expect((await get(outsider, id)).status).toBe(404);
    }
    expect((await get(outsider, 'not-an-id')).status).toBe(400);
  });

  it('shows the page, stage and open calls, and nothing else about the workspace', async () => {
    const secret = await h.json(`/api/v1/projects/${publicId}/milestones`, {
      method: 'POST',
      cookie: owner.cookie,
      body: { title: 'Close the seed round' },
    });
    expect(secret.status).toBe(201);
    const idea = await h.json(`/api/v1/projects/${publicId}/milestones`, {
      method: 'POST',
      cookie: owner.cookie,
      body: { title: 'Idea' },
    });
    await h.json(`/api/v1/milestones/${idea.body.data.id}`, {
      method: 'PATCH',
      cookie: owner.cookie,
      body: { status: 'completed' },
    });
    const callId = await createTask(h, owner, publicId, { title: 'Design the booking screen' });
    await createTask(h, owner, publicId, { title: 'Finished ask', status: 'done' });

    const { status, body } = await get(outsider, publicId);
    expect(status).toBe(200);
    // Exact shape: a new field here is a decision about what strangers may see.
    expect(body.data).toEqual({
      id: publicId,
      workspaceId: null,
      name: 'Washr',
      description: 'Laundry slots for hostels',
      stage: 'Building MVP',
      openCallCount: 1,
      leads: [{ userId: owner.id, name: 'Owner', image: null }],
      createdAt: expect.any(String),
      openCalls: [
        {
          id: callId,
          title: 'Design the booking screen',
          description: null,
          createdAt: expect.any(String),
        },
      ],
    });
    expect((await get(member, publicId)).body.data.workspaceId).toBe(ws);
  });

  it('does not open the project, its tasks or its workspace to outsiders', async () => {
    const taskId = (await get(outsider, publicId)).body.data.openCalls[0].id as string;
    for (const path of [
      `/workspaces/${ws}`,
      `/workspaces/${ws}/members`,
      `/workspaces/${ws}/projects`,
      `/projects/${publicId}`,
      `/projects/${publicId}/members`,
      `/projects/${publicId}/tasks`,
      `/projects/${publicId}/milestones`,
      `/tasks/${taskId}`,
      `/tasks/${taskId}/comments`,
      `/tasks/${taskId}/activity`,
    ]) {
      expect((await h.json(`/api/v1${path}`, { cookie: outsider.cookie })).status, path).toBe(404);
    }
    expect((await patch(outsider, publicId, { name: 'pwned' })).status).toBe(404);
  });

  it('keeps a public project open to every workspace member, as before', async () => {
    const res = await h.json(`/api/v1/projects/${publicId}`, { cookie: member.cookie });
    expect(res.status).toBe(200);
    const inWorkspace = await h.json(`/api/v1/workspaces/${ws}/projects`, {
      cookie: member.cookie,
    });
    expect(inWorkspace.body.data.map((p: Listed) => p.name).sort()).toEqual(['Team only', 'Washr']);
  });

  it('searches name and description, and paginates newest first', async () => {
    const other = await createWorkspace(h, owner, 'Others');
    await createProject(h, owner, other, { name: 'Bench', visibility: 'public' });
    await createProject(h, owner, other, { name: 'Zed 100%', visibility: 'public' });
    expect(await names(outsider, '?q=LAUNDRY')).toEqual(['Washr']);
    expect(await names(outsider, `?q=${encodeURIComponent('%')}`)).toEqual(['Zed 100%']);
    expect(await names(outsider, '?q=laundyr')).toEqual(['Washr']);
    expect(await names(outsider, '?q=bnech')).toEqual(['Bench']);
    expect(await names(outsider, '?q=secret')).toEqual([]);
    expect(await names(outsider, '?q=secert')).toEqual([]);
    const first = await list(outsider, '?pageSize=2');
    const second = await list(outsider, '?pageSize=2&page=2');
    expect(first.meta).toMatchObject({ total: 3, totalPages: 2 });
    expect(new Set([...first.data, ...second.data].map((v) => v.id)).size).toBe(3);
    expect(second.data.map((v) => v.name)).toEqual(['Washr']);
  });
});

describe('publishing', () => {
  it('takes a workspace owner or admin, not just the project manager', async () => {
    const managed = await createProject(h, member, ws, { name: 'Side project' });
    const denied = await patch(member, managed, { visibility: 'public' });
    expect(denied.status).toBe(403);
    expect(denied.body.error.message).toMatch(/owners and admins/);
    const created = await h.json(`/api/v1/workspaces/${ws}/projects`, {
      method: 'POST',
      cookie: member.cookie,
      body: { name: 'Sneaky', visibility: 'public' },
    });
    expect(created.status).toBe(403);
    expect(await names(outsider, '?q=side')).toEqual([]);

    expect((await patch(admin, managed, { visibility: 'public' })).status).toBe(200);
    expect(await names(outsider, '?q=side')).toEqual(['Side project']);

    // Its manager can still edit it, and take it down.
    const edited = await patch(member, managed, { description: 'Edited', visibility: 'public' });
    expect(edited.status).toBe(200);
    expect((await patch(member, managed, { visibility: 'workspace' })).status).toBe(200);
    expect((await get(outsider, managed)).status).toBe(404);
  });

  it('leaves new projects unpublished and hides archived ones', async () => {
    const id = await createProject(h, owner, ws, { name: 'Old idea' });
    expect((await get(outsider, id)).status).toBe(404);
    await patch(owner, id, { visibility: 'public' });
    expect((await get(outsider, id)).status).toBe(200);
    await patch(owner, id, { status: 'archived' });
    expect((await get(outsider, id)).status).toBe(404);
    expect(await names(outsider, '?q=old')).toEqual([]);
  });
});

describe('people', () => {
  it('lists only leads whose profile is public', async () => {
    const shy = await createPerson(h, 'Shy founder');
    const shyWs = await createWorkspace(h, shy, 'Shy');
    const id = await createProject(h, shy, shyWs, { name: 'Shy venture', visibility: 'public' });
    expect((await get(outsider, id)).body.data.leads).toHaveLength(1);
    await h.json('/api/v1/profiles/me', {
      method: 'PATCH',
      cookie: shy.cookie,
      body: { isPublic: false },
    });
    expect((await get(outsider, id)).body.data.leads).toEqual([]);
  });

  it('hides a venture when there is a block with one of its leads, in either direction', async () => {
    const founder = await createPerson(h, 'Blocked founder');
    const blocker = await createPerson(h, 'Blocker');
    const blocked = await createPerson(h, 'Blocked viewer');
    const id = await createProject(h, founder, await createWorkspace(h, founder, 'Quiet'), {
      name: 'Quiet venture',
      visibility: 'public',
    });
    const block = (from: TestUser, to: TestUser) =>
      h.json('/api/v1/blocks', { method: 'POST', cookie: from.cookie, body: { userId: to.id } });
    expect((await block(blocker, founder)).status).toBeLessThan(300);
    expect((await block(founder, blocked)).status).toBeLessThan(300);

    for (const viewer of [blocker, blocked]) {
      expect((await get(viewer, id)).status).toBe(404);
      expect(await names(viewer, '?q=quiet')).toEqual([]);
    }
    expect(await names(outsider, '?q=quiet')).toEqual(['Quiet venture']);
  });
});

describe('public timeline', () => {
  interface Post {
    kind: string;
    id: string;
    venture: { id: string; name: string };
    openCall: { title: string } | null;
  }
  const feed = async (viewer: TestUser, query = '') => {
    const res = await h.json(`/api/v1/ventures/feed${query}`, { cookie: viewer.cookie });
    expect(res.status).toBe(200);
    return res.body as { data: Post[]; meta: { nextCursor: string | null } };
  };

  it('mixes new ventures and open calls, newest first, and pages without gaps', async () => {
    const t = await createPerson(h, 'Timeline founder');
    const ws2 = await createWorkspace(h, t, 'Timeline team');
    const first = await createProject(h, t, ws2, { name: 'TL first', visibility: 'public' });
    await createTask(h, t, first, { title: 'TL call one' });
    await createProject(h, t, ws2, { name: 'TL hidden' });
    const second = await createProject(h, t, ws2, { name: 'TL second', visibility: 'public' });
    await createTask(h, t, second, { title: 'TL call two' });
    await createTask(h, t, second, { title: 'TL closed', status: 'done' });

    const label = (p: Post) => (p.kind === 'venture' ? p.venture.name : p.openCall!.title);
    const top = (await feed(outsider, '?limit=4')).data.map(label);
    expect(top).toEqual(['TL call two', 'TL second', 'TL call one', 'TL first']);

    // Walking two at a time returns every post exactly once.
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const page = await feed(outsider, `?limit=2${cursor ? `&cursor=${cursor}` : ''}`);
      seen.push(...page.data.map((p) => `${p.kind}:${p.id}`));
      cursor = page.meta.nextCursor;
    } while (cursor);
    expect(new Set(seen).size).toBe(seen.length);
    const all = (await feed(outsider, '?limit=50')).data;
    expect(seen).toEqual(all.map((p) => `${p.kind}:${p.id}`));
    expect(all.map(label)).not.toContain('TL hidden');
    expect(all.map(label)).not.toContain('TL closed');
  });

  it('says which posts are from your own team', async () => {
    const mine = (await feed(owner, '?limit=50')).data.find((p) => p.venture.id === publicId);
    expect(mine).toMatchObject({ venture: { workspaceId: ws } });
    const theirs = (await feed(outsider, '?limit=50')).data.find((p) => p.venture.id === publicId);
    expect(theirs).toMatchObject({ venture: { workspaceId: null } });
  });

  it('rejects a cursor it did not issue and needs a session', async () => {
    expect(
      (await h.json('/api/v1/ventures/feed?cursor=bm9wZQ', { cookie: outsider.cookie })).status,
    ).toBe(400);
    expect((await h.json('/api/v1/ventures/feed')).status).toBe(401);
  });
});
