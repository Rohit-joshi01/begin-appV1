import { task } from '@begin/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestHarness, type TestHarness, type TestUser } from '../helpers/app';
import { addMember, createProject, createTask, createWorkspace } from '../helpers/fixtures';

let h: TestHarness;
let owner: TestUser;
let dev: TestUser;
let viewer: TestUser;
let wsId: string;
let projectId: string;

beforeAll(async () => {
  h = await createTestHarness();
  owner = await h.signUp({ name: 'Owner' });
  dev = await h.signUp({ name: 'Dev' });
  viewer = await h.signUp({ name: 'Viewer' });
  wsId = await createWorkspace(h, owner);
  await addMember(h, owner, wsId, dev);
  await addMember(h, owner, wsId, viewer);
  projectId = await createProject(h, owner, wsId, { name: 'App' });
  await h.json(`/api/v1/projects/${projectId}/members`, {
    method: 'POST',
    cookie: owner.cookie,
    body: { userId: dev.id },
  });
});
afterAll(() => {
  h.cleanup();
});

const tasks = () => `/api/v1/projects/${projectId}/tasks`;

describe('creating tasks', () => {
  it('creates one when the same request arrives several times', async () => {
    const post = (who: TestUser, body: Record<string, unknown>) =>
      h.json(tasks(), { method: 'POST', cookie: who.cookie, body });
    const ask = { title: 'Need a designer', description: '3 hrs a week' };
    const atOnce = await Promise.all(Array.from({ length: 5 }, () => post(owner, ask)));
    expect(atOnce.map((r) => r.status).sort()).toEqual([201, 409, 409, 409, 409]);
    expect(atOnce.find((r) => r.status === 409)?.body.error.message).toBe(
      'You already posted this a moment ago.',
    );
    // Other words, another person, or a minute later: a new one as usual.
    expect((await post(owner, { ...ask, description: 'Remote' })).status).toBe(201);
    const bare = { title: ask.title };
    expect((await post(owner, bare)).status).toBe(201);
    expect((await post(owner, bare)).status).toBe(409);
    expect((await post(dev, ask)).status).toBe(201);
    await h.db
      .update(task)
      .set({ createdAt: new Date(Date.now() - 61_000) })
      .where(eq(task.title, ask.title));
    expect((await post(owner, ask)).status).toBe(201);
    await h.db.delete(task).where(eq(task.title, ask.title));
  });

  it('creates a task with multiple assignees and records activity', async () => {
    const { status, body } = await h.json(tasks(), {
      method: 'POST',
      cookie: owner.cookie,
      body: {
        title: 'Build login',
        priority: 'high',
        dueDate: '2027-01-15T09:00:00.000Z',
        assigneeIds: [owner.id, dev.id],
      },
    });
    expect(status).toBe(201);
    expect(body.data).toMatchObject({
      title: 'Build login',
      status: 'todo',
      priority: 'high',
      dueDate: '2027-01-15T09:00:00.000Z',
      completedAt: null,
      createdById: owner.id,
    });
    expect(body.data.assignees.map((a: { userId: string }) => a.userId).sort()).toEqual(
      [owner.id, dev.id].sort(),
    );

    const activity = await h.json(`/api/v1/tasks/${body.data.id}/activity`, {
      cookie: dev.cookie,
    });
    expect(activity.body.data.map((a: { type: string }) => a.type)).toEqual(['created']);

    const notif = await h.json('/api/v1/notifications', { cookie: dev.cookie });
    expect(notif.body.data[0]).toMatchObject({ type: 'task_assigned' });
    // The creator is not notified about assigning themselves.
    const own = await h.json('/api/v1/notifications', { cookie: owner.cookie });
    expect(own.body.data.some((n: { type: string }) => n.type === 'task_assigned')).toBe(false);
  });

  it('rejects assignees who are not project members', async () => {
    const res = await h.json(tasks(), {
      method: 'POST',
      cookie: owner.cookie,
      body: { title: 'x', assigneeIds: [viewer.id] },
    });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toBe('assigneeIds');
  });

  it('lets workspace members who are not on the project read but not write', async () => {
    const taskId = await createTask(h, owner, projectId);
    expect((await h.json(`/api/v1/tasks/${taskId}`, { cookie: viewer.cookie })).status).toBe(200);
    const create = await h.json(tasks(), {
      method: 'POST',
      cookie: viewer.cookie,
      body: { title: 'x' },
    });
    expect(create.status).toBe(403);
    const update = await h.json(`/api/v1/tasks/${taskId}`, {
      method: 'PATCH',
      cookie: viewer.cookie,
      body: { title: 'hijack' },
    });
    expect(update.status).toBe(403);
  });

  it('validates the body', async () => {
    for (const body of [
      {},
      { title: '' },
      { title: 'x', status: 'blocked' },
      { title: 'x', dueDate: 'tomorrow' },
      { title: 'x', assigneeIds: ['not-a-uuid'] },
    ]) {
      const res = await h.json(tasks(), { method: 'POST', cookie: owner.cookie, body });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
  });
});

describe('updating tasks', () => {
  it('tracks status changes and completedAt', async () => {
    const taskId = await createTask(h, dev, projectId, { title: 'Ship it' });
    const done = await h.json(`/api/v1/tasks/${taskId}`, {
      method: 'PATCH',
      cookie: dev.cookie,
      body: { status: 'done', priority: 'urgent' },
    });
    expect(done.status).toBe(200);
    expect(done.body.data.status).toBe('done');
    expect(done.body.data.completedAt).not.toBeNull();

    const reopened = await h.json(`/api/v1/tasks/${taskId}`, {
      method: 'PATCH',
      cookie: dev.cookie,
      body: { status: 'in_progress' },
    });
    expect(reopened.body.data.completedAt).toBeNull();

    const activity = await h.json(`/api/v1/tasks/${taskId}/activity`, { cookie: dev.cookie });
    expect(activity.body.data.map((a: { type: string }) => a.type)).toEqual([
      'status_changed',
      'updated',
      'status_changed',
      'created',
    ]);
    expect(activity.body.data[0].data).toEqual({ from: 'done', to: 'in_progress' });
  });

  it('only the creator or a manager can delete a task', async () => {
    const byOwner = await createTask(h, owner, projectId);
    const del = await h.json(`/api/v1/tasks/${byOwner}`, { method: 'DELETE', cookie: dev.cookie });
    expect(del.status).toBe(403);

    const byDev = await createTask(h, dev, projectId);
    expect(
      (await h.json(`/api/v1/tasks/${byDev}`, { method: 'DELETE', cookie: dev.cookie })).status,
    ).toBe(200);
    expect(
      (await h.json(`/api/v1/tasks/${byOwner}`, { method: 'DELETE', cookie: owner.cookie })).status,
    ).toBe(200);
    expect((await h.json(`/api/v1/tasks/${byOwner}`, { cookie: owner.cookie })).status).toBe(404);
  });
});

describe('assignees', () => {
  it('assigns and unassigns users', async () => {
    const taskId = await createTask(h, owner, projectId);
    const add = await h.json(`/api/v1/tasks/${taskId}/assignees`, {
      method: 'POST',
      cookie: owner.cookie,
      body: { userId: dev.id },
    });
    expect(add.status).toBe(200);
    expect(add.body.data.assignees).toEqual([
      expect.objectContaining({ userId: dev.id, name: 'Dev' }),
    ]);

    const dup = await h.json(`/api/v1/tasks/${taskId}/assignees`, {
      method: 'POST',
      cookie: owner.cookie,
      body: { userId: dev.id },
    });
    expect(dup.status).toBe(409);

    const remove = await h.json(`/api/v1/tasks/${taskId}/assignees/${dev.id}`, {
      method: 'DELETE',
      cookie: owner.cookie,
    });
    expect(remove.body.data.assignees).toEqual([]);

    const again = await h.json(`/api/v1/tasks/${taskId}/assignees/${dev.id}`, {
      method: 'DELETE',
      cookie: owner.cookie,
    });
    expect(again.status).toBe(404);
  });
});

describe('comments', () => {
  it('adds, lists and deletes comments with author checks', async () => {
    const taskId = await createTask(h, owner, projectId, { assigneeIds: [owner.id] });
    const c1 = await h.json(`/api/v1/tasks/${taskId}/comments`, {
      method: 'POST',
      cookie: dev.cookie,
      body: { body: 'Looks good' },
    });
    expect(c1.status).toBe(201);
    expect(c1.body.data).toMatchObject({ body: 'Looks good', authorId: dev.id, authorName: 'Dev' });

    const notif = await h.json('/api/v1/notifications', { cookie: owner.cookie });
    expect(notif.body.data[0]).toMatchObject({ type: 'task_commented' });

    const list = await h.json(`/api/v1/tasks/${taskId}/comments`, { cookie: viewer.cookie });
    expect(list.body.meta.total).toBe(1);

    const viewerComment = await h.json(`/api/v1/tasks/${taskId}/comments`, {
      method: 'POST',
      cookie: viewer.cookie,
      body: { body: 'hi' },
    });
    expect(viewerComment.status).toBe(403);

    const ownerComment = await h.json(`/api/v1/tasks/${taskId}/comments`, {
      method: 'POST',
      cookie: owner.cookie,
      body: { body: 'Thanks' },
    });
    const devDeletesOwners = await h.json(
      `/api/v1/tasks/${taskId}/comments/${ownerComment.body.data.id}`,
      { method: 'DELETE', cookie: dev.cookie },
    );
    expect(devDeletesOwners.status).toBe(403);

    const ownerDeletesDevs = await h.json(`/api/v1/tasks/${taskId}/comments/${c1.body.data.id}`, {
      method: 'DELETE',
      cookie: owner.cookie,
    });
    expect(ownerDeletesDevs.status).toBe(200);

    // A comment id under the wrong task is not found.
    const otherTask = await createTask(h, owner, projectId);
    const wrongTask = await h.json(
      `/api/v1/tasks/${otherTask}/comments/${ownerComment.body.data.id}`,
      { method: 'DELETE', cookie: owner.cookie },
    );
    expect(wrongTask.status).toBe(404);
  });

  it('rejects an empty comment', async () => {
    const taskId = await createTask(h, owner, projectId);
    const res = await h.json(`/api/v1/tasks/${taskId}/comments`, {
      method: 'POST',
      cookie: owner.cookie,
      body: { body: '   ' },
    });
    expect(res.status).toBe(400);
  });
});

describe('listing, filtering and sorting', () => {
  it('filters by status, priority, assignee and search; sorts by priority', async () => {
    const pid = await createProject(h, owner, wsId, { name: 'Filters' });
    await h.json(`/api/v1/projects/${pid}/members`, {
      method: 'POST',
      cookie: owner.cookie,
      body: { userId: dev.id },
    });
    await createTask(h, owner, pid, { title: 'Low one', priority: 'low' });
    await createTask(h, owner, pid, {
      title: 'Urgent fix',
      priority: 'urgent',
      status: 'in_progress',
    });
    await createTask(h, owner, pid, { title: 'Medium', assigneeIds: [dev.id] });

    const base = `/api/v1/projects/${pid}/tasks`;
    const titles = async (qs: string) =>
      (await h.json(`${base}?${qs}`, { cookie: owner.cookie })).body.data.map(
        (t: { title: string }) => t.title,
      );

    expect(await titles('status=in_progress')).toEqual(['Urgent fix']);
    expect(await titles('priority=low')).toEqual(['Low one']);
    expect(await titles(`assigneeId=${dev.id}`)).toEqual(['Medium']);
    expect(await titles('q=fix')).toEqual(['Urgent fix']);
    expect(await titles('sort=priority&order=desc')).toEqual(['Urgent fix', 'Medium', 'Low one']);
    expect(await titles('sort=priority&order=asc')).toEqual(['Low one', 'Medium', 'Urgent fix']);

    const paged = await h.json(`${base}?pageSize=2&page=2`, { cookie: owner.cookie });
    expect(paged.body.meta).toEqual({ page: 2, pageSize: 2, total: 3, totalPages: 2 });
    expect(paged.body.data).toHaveLength(1);

    const bad = await h.json(`${base}?sort=title`, { cookie: owner.cookie });
    expect(bad.status).toBe(400);
  });
});
