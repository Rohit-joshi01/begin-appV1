import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestHarness, type TestHarness, type TestUser } from '../helpers/app';
import { addMember, createProject, createWorkspace, MISSING_ID } from '../helpers/fixtures';

let h: TestHarness;
let owner: TestUser;
let admin: TestUser;
let member: TestUser;
let other: TestUser;
let wsId: string;

beforeAll(async () => {
  h = await createTestHarness();
  owner = await h.signUp({ name: 'Owner' });
  admin = await h.signUp({ name: 'Admin' });
  member = await h.signUp({ name: 'Member' });
  other = await h.signUp({ name: 'Other member' });
  wsId = await createWorkspace(h, owner);
  await addMember(h, owner, wsId, admin, 'admin');
  await addMember(h, owner, wsId, member);
  await addMember(h, owner, wsId, other);
});
afterAll(() => {
  h.cleanup();
});

const projects = (ws = wsId) => `/api/v1/workspaces/${ws}/projects`;

describe('create and read projects', () => {
  it('lets any workspace member create a project and become its manager', async () => {
    const { status, body } = await h.json(projects(), {
      method: 'POST',
      cookie: member.cookie,
      body: { name: 'Landing page', description: 'Marketing site' },
    });
    expect(status).toBe(201);
    expect(body.data).toMatchObject({
      workspaceId: wsId,
      name: 'Landing page',
      status: 'active',
      visibility: 'workspace',
      categoryId: null,
      createdById: member.id,
    });
    const members = await h.json(`/api/v1/projects/${body.data.id}/members`, {
      cookie: member.cookie,
    });
    expect(members.body.data).toEqual([
      expect.objectContaining({ userId: member.id, role: 'manager' }),
    ]);
  });

  it('rejects duplicate project names in the same workspace', async () => {
    await createProject(h, owner, wsId, { name: 'Unique Name' });
    const dup = await h.json(projects(), {
      method: 'POST',
      cookie: owner.cookie,
      body: { name: 'Unique Name' },
    });
    expect(dup.status).toBe(409);
  });

  it('rejects invalid enum values', async () => {
    const res = await h.json(projects(), {
      method: 'POST',
      cookie: owner.cookie,
      body: { name: 'X', visibility: 'everyone' },
    });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toBe('visibility');
  });

  it('returns 404 for a missing project', async () => {
    const res = await h.json(`/api/v1/projects/${MISSING_ID}`, { cookie: owner.cookie });
    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe('Project not found');
  });
});

describe('private projects', () => {
  it('are visible only to project members and workspace owners/admins', async () => {
    const privateId = await createProject(h, member, wsId, {
      name: 'Stealth',
      visibility: 'private',
    });

    for (const u of [member, owner, admin]) {
      expect((await h.json(`/api/v1/projects/${privateId}`, { cookie: u.cookie })).status).toBe(
        200,
      );
    }
    const hidden = await h.json(`/api/v1/projects/${privateId}`, { cookie: other.cookie });
    expect(hidden.status).toBe(404);

    const listOther = await h.json(`${projects()}?pageSize=100`, { cookie: other.cookie });
    expect(listOther.body.data.map((p: { id: string }) => p.id)).not.toContain(privateId);
    const listAdmin = await h.json(`${projects()}?pageSize=100`, { cookie: admin.cookie });
    expect(listAdmin.body.data.map((p: { id: string }) => p.id)).toContain(privateId);

    // Adding `other` to the project grants access.
    const add = await h.json(`/api/v1/projects/${privateId}/members`, {
      method: 'POST',
      cookie: member.cookie,
      body: { userId: other.id },
    });
    expect(add.status).toBe(201);
    expect((await h.json(`/api/v1/projects/${privateId}`, { cookie: other.cookie })).status).toBe(
      200,
    );
  });
});

describe('update and delete permissions', () => {
  it('only project managers and workspace owners/admins can manage a project', async () => {
    const pid = await createProject(h, member, wsId);

    const byOther = await h.json(`/api/v1/projects/${pid}`, {
      method: 'PATCH',
      cookie: other.cookie,
      body: { status: 'archived' },
    });
    expect(byOther.status).toBe(403);

    const byManager = await h.json(`/api/v1/projects/${pid}`, {
      method: 'PATCH',
      cookie: member.cookie,
      body: { status: 'on_hold', description: null },
    });
    expect(byManager.status).toBe(200);
    expect(byManager.body.data).toMatchObject({ status: 'on_hold', description: null });

    expect(
      (await h.json(`/api/v1/projects/${pid}`, { method: 'DELETE', cookie: other.cookie })).status,
    ).toBe(403);
    expect(
      (await h.json(`/api/v1/projects/${pid}`, { method: 'DELETE', cookie: admin.cookie })).status,
    ).toBe(200);
    expect((await h.json(`/api/v1/projects/${pid}`, { cookie: admin.cookie })).status).toBe(404);
  });
});

describe('project members', () => {
  it('only accepts users who belong to the workspace', async () => {
    const pid = await createProject(h, owner, wsId);
    const stranger = await h.signUp();
    const res = await h.json(`/api/v1/projects/${pid}/members`, {
      method: 'POST',
      cookie: owner.cookie,
      body: { userId: stranger.id },
    });
    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe('Workspace member not found');
  });

  it('updates roles, rejects duplicates, and protects the last manager', async () => {
    const pid = await createProject(h, owner, wsId);
    const add = await h.json(`/api/v1/projects/${pid}/members`, {
      method: 'POST',
      cookie: owner.cookie,
      body: { userId: member.id },
    });
    expect(add.body.data.role).toBe('member');

    const dup = await h.json(`/api/v1/projects/${pid}/members`, {
      method: 'POST',
      cookie: owner.cookie,
      body: { userId: member.id },
    });
    expect(dup.status).toBe(409);

    const lastManager = await h.json(`/api/v1/projects/${pid}/members/${owner.id}`, {
      method: 'DELETE',
      cookie: owner.cookie,
    });
    expect(lastManager.status).toBe(409);

    const promote = await h.json(`/api/v1/projects/${pid}/members/${member.id}`, {
      method: 'PATCH',
      cookie: owner.cookie,
      body: { role: 'manager' },
    });
    expect(promote.body.data.role).toBe('manager');

    const removeOwner = await h.json(`/api/v1/projects/${pid}/members/${owner.id}`, {
      method: 'DELETE',
      cookie: member.cookie,
    });
    expect(removeOwner.status).toBe(200);

    const missing = await h.json(`/api/v1/projects/${pid}/members/${other.id}`, {
      method: 'PATCH',
      cookie: member.cookie,
      body: { role: 'member' },
    });
    expect(missing.status).toBe(404);
  });

  it('notifies users added to a project', async () => {
    const pid = await createProject(h, owner, wsId, { name: 'Notify me' });
    await h.json(`/api/v1/projects/${pid}/members`, {
      method: 'POST',
      cookie: owner.cookie,
      body: { userId: other.id },
    });
    const n = await h.json('/api/v1/notifications', { cookie: other.cookie });
    expect(n.body.data[0]).toMatchObject({
      type: 'project_member_added',
      title: 'You were added to Notify me',
    });
  });
});

describe('categories, filtering, search and sorting', () => {
  it('manages categories and filters projects by them', async () => {
    const ws = await createWorkspace(h, owner, 'Filtering');
    const cat = await h.json(`/api/v1/workspaces/${ws}/project-categories`, {
      method: 'POST',
      cookie: owner.cookie,
      body: { name: 'Growth', color: '#1f6feb' },
    });
    expect(cat.status).toBe(201);
    const catId = cat.body.data.id as string;

    const dupCat = await h.json(`/api/v1/workspaces/${ws}/project-categories`, {
      method: 'POST',
      cookie: owner.cookie,
      body: { name: 'Growth' },
    });
    expect(dupCat.status).toBe(409);

    await createProject(h, owner, ws, { name: 'Alpha growth', categoryId: catId });
    await createProject(h, owner, ws, { name: 'Beta', status: 'completed' });
    await createProject(h, owner, ws, { name: 'Gamma 100%_done' });

    const byCat = await h.json(`${projects(ws)}?categoryId=${catId}`, { cookie: owner.cookie });
    expect(byCat.body.data.map((p: { name: string }) => p.name)).toEqual(['Alpha growth']);

    const byStatus = await h.json(`${projects(ws)}?status=completed`, { cookie: owner.cookie });
    expect(byStatus.body.data.map((p: { name: string }) => p.name)).toEqual(['Beta']);

    const search = await h.json(`${projects(ws)}?q=${encodeURIComponent('%_')}`, {
      cookie: owner.cookie,
    });
    expect(search.body.data.map((p: { name: string }) => p.name)).toEqual(['Gamma 100%_done']);

    const sorted = await h.json(`${projects(ws)}?sort=name&order=asc`, { cookie: owner.cookie });
    expect(sorted.body.data.map((p: { name: string }) => p.name)).toEqual([
      'Alpha growth',
      'Beta',
      'Gamma 100%_done',
    ]);

    const list = await h.json(`/api/v1/workspaces/${ws}/project-categories`, {
      cookie: owner.cookie,
    });
    expect(list.body.data).toHaveLength(1);

    const del = await h.json(`/api/v1/workspaces/${ws}/project-categories/${catId}`, {
      method: 'DELETE',
      cookie: owner.cookie,
    });
    expect(del.status).toBe(200);
    const after = await h.json(`${projects(ws)}?q=Alpha`, { cookie: owner.cookie });
    expect(after.body.data[0].categoryId).toBeNull();
  });

  it('rejects a category from another workspace', async () => {
    const otherWs = await createWorkspace(h, owner, 'Other WS');
    const cat = await h.json(`/api/v1/workspaces/${otherWs}/project-categories`, {
      method: 'POST',
      cookie: owner.cookie,
      body: { name: 'Foreign' },
    });
    const res = await h.json(projects(), {
      method: 'POST',
      cookie: owner.cookie,
      body: { name: 'Cross-category', categoryId: cat.body.data.id },
    });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toBe('categoryId');
  });

  it('forbids members from managing categories', async () => {
    const res = await h.json(`/api/v1/workspaces/${wsId}/project-categories`, {
      method: 'POST',
      cookie: member.cookie,
      body: { name: 'Nope' },
    });
    expect(res.status).toBe(403);
    const del = await h.json(`/api/v1/workspaces/${wsId}/project-categories/${MISSING_ID}`, {
      method: 'DELETE',
      cookie: owner.cookie,
    });
    expect(del.status).toBe(404);
  });
});
