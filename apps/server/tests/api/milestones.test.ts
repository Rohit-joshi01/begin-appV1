import { milestone } from '@begin/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestHarness, type TestHarness, type TestUser } from '../helpers/app';
import { addMember, createProject, createTask, createWorkspace } from '../helpers/fixtures';

let h: TestHarness;
let owner: TestUser;
let contributor: TestUser;
let viewer: TestUser;
let projectId: string;
let wsId: string;

beforeAll(async () => {
  h = await createTestHarness();
  owner = await h.signUp();
  contributor = await h.signUp();
  viewer = await h.signUp();
  wsId = await createWorkspace(h, owner);
  await addMember(h, owner, wsId, contributor);
  await addMember(h, owner, wsId, viewer);
  projectId = await createProject(h, owner, wsId);
  await h.json(`/api/v1/projects/${projectId}/members`, {
    method: 'POST',
    cookie: owner.cookie,
    body: { userId: contributor.id },
  });
});
afterAll(() => {
  h.cleanup();
});

const create = (cookie: string, body: Record<string, unknown> = { title: 'MVP' }) =>
  h.json(`/api/v1/projects/${projectId}/milestones`, { method: 'POST', cookie, body });

describe('milestones', () => {
  it('creates one when the same request arrives several times', async () => {
    const body = { title: 'Only once', description: 'x', dueDate: '2027-03-01T00:00:00Z' };
    const atOnce = await Promise.all(
      Array.from({ length: 5 }, () => create(contributor.cookie, body)),
    );
    expect(atOnce.map((r) => r.status).sort()).toEqual([201, 409, 409, 409, 409]);
    const made = atOnce.find((r) => r.status === 201);
    expect(made?.body.data).toMatchObject({
      projectId,
      title: 'Only once',
      description: 'x',
      status: 'open',
      dueDate: '2027-03-01T00:00:00.000Z',
    });
    await h.db
      .update(milestone)
      .set({ createdAt: new Date(Date.now() - 61_000) })
      .where(eq(milestone.title, 'Only once'));
    const later = await create(contributor.cookie, { title: 'Only once' });
    expect(later.status).toBe(201);
    expect(later.body.data).toMatchObject({ description: null, dueDate: null });
  });

  it('tracks progress as tasks are linked and completed', async () => {
    const m = await create(contributor.cookie, { title: 'MVP', dueDate: '2027-03-01T00:00:00Z' });
    expect(m.status).toBe(201);
    expect(m.body.data).toMatchObject({
      title: 'MVP',
      status: 'open',
      dueDate: '2027-03-01T00:00:00.000Z',
      taskIds: [],
      progress: { totalTasks: 0, completedTasks: 0, percentComplete: 0 },
    });
    const mid = m.body.data.id as string;

    const t1 = await createTask(h, owner, projectId, { status: 'done' });
    const t2 = await createTask(h, owner, projectId);
    const t3 = await createTask(h, owner, projectId, { status: 'cancelled' });
    for (const taskId of [t1, t2, t3]) {
      const res = await h.json(`/api/v1/milestones/${mid}/tasks`, {
        method: 'POST',
        cookie: contributor.cookie,
        body: { taskId },
      });
      expect(res.status).toBe(200);
    }

    const detail = await h.json(`/api/v1/milestones/${mid}`, { cookie: viewer.cookie });
    expect(detail.body.data.taskIds).toEqual([t1, t2, t3]);
    expect(detail.body.data.progress).toEqual({
      totalTasks: 2,
      completedTasks: 1,
      percentComplete: 50,
    });

    await h.json(`/api/v1/tasks/${t2}`, {
      method: 'PATCH',
      cookie: owner.cookie,
      body: { status: 'done' },
    });
    const list = await h.json(`/api/v1/projects/${projectId}/milestones`, {
      cookie: viewer.cookie,
    });
    const listed = (list.body.data as { id: string }[]).find((x) => x.id === mid);
    expect(listed).toMatchObject({ progress: { percentComplete: 100 } });

    const unlink = await h.json(`/api/v1/milestones/${mid}/tasks/${t1}`, {
      method: 'DELETE',
      cookie: contributor.cookie,
    });
    expect(unlink.body.data.taskIds).toEqual([t2, t3]);
    const unlinkAgain = await h.json(`/api/v1/milestones/${mid}/tasks/${t1}`, {
      method: 'DELETE',
      cookie: contributor.cookie,
    });
    expect(unlinkAgain.status).toBe(404);
  });

  it('allows a task in only one milestone and only from the same project', async () => {
    const a = (await create(owner.cookie, { title: 'A' })).body.data.id as string;
    const b = (await create(owner.cookie, { title: 'B' })).body.data.id as string;
    const taskId = await createTask(h, owner, projectId);
    await h.json(`/api/v1/milestones/${a}/tasks`, {
      method: 'POST',
      cookie: owner.cookie,
      body: { taskId },
    });
    const second = await h.json(`/api/v1/milestones/${b}/tasks`, {
      method: 'POST',
      cookie: owner.cookie,
      body: { taskId },
    });
    expect(second.status).toBe(409);

    const otherProject = await createProject(h, owner, wsId);
    const foreignTask = await createTask(h, owner, otherProject);
    const cross = await h.json(`/api/v1/milestones/${a}/tasks`, {
      method: 'POST',
      cookie: owner.cookie,
      body: { taskId: foreignTask },
    });
    expect(cross.status).toBe(404);
  });

  it('enforces contribute/manage permissions', async () => {
    expect((await create(viewer.cookie)).status).toBe(403);
    const mid = (await create(contributor.cookie, { title: 'Perms' })).body.data.id as string;

    const update = await h.json(`/api/v1/milestones/${mid}`, {
      method: 'PATCH',
      cookie: contributor.cookie,
      body: { status: 'completed', description: 'Done' },
    });
    expect(update.status).toBe(200);
    expect(update.body.data).toMatchObject({ status: 'completed', description: 'Done' });

    const delByContributor = await h.json(`/api/v1/milestones/${mid}`, {
      method: 'DELETE',
      cookie: contributor.cookie,
    });
    expect(delByContributor.status).toBe(403);
    const delByOwner = await h.json(`/api/v1/milestones/${mid}`, {
      method: 'DELETE',
      cookie: owner.cookie,
    });
    expect(delByOwner.status).toBe(200);
    expect((await h.json(`/api/v1/milestones/${mid}`, { cookie: owner.cookie })).status).toBe(404);
  });

  it('rejects an empty update and an invalid status', async () => {
    const mid = (await create(owner.cookie, { title: 'V' })).body.data.id as string;
    for (const body of [{}, { status: 'closed' }]) {
      const res = await h.json(`/api/v1/milestones/${mid}`, {
        method: 'PATCH',
        cookie: owner.cookie,
        body,
      });
      expect(res.status).toBe(400);
    }
  });
});
