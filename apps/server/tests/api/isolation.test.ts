/**
 * Multi-tenant isolation: two users, two workspaces. Every cross-tenant attempt must fail
 * without revealing whether the target exists.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestHarness, type TestHarness, type TestUser } from '../helpers/app';
import { addMember, createProject, createTask, createWorkspace } from '../helpers/fixtures';

let h: TestHarness;
let alice: TestUser;
let bob: TestUser;
let wsA: string;
let wsB: string;
let projectB: string;
let privateB: string;
let taskB: string;
let milestoneB: string;

beforeAll(async () => {
  h = await createTestHarness();
  alice = await h.signUp({ name: 'Alice' });
  bob = await h.signUp({ name: 'Bob' });
  wsA = await createWorkspace(h, alice, 'Workspace A');
  wsB = await createWorkspace(h, bob, 'Workspace B');
  projectB = await createProject(h, bob, wsB, { name: 'B project' });
  privateB = await createProject(h, bob, wsB, { name: 'B private', visibility: 'private' });
  taskB = await createTask(h, bob, projectB, { title: 'B task' });
  milestoneB = (
    await h.json(`/api/v1/projects/${projectB}/milestones`, {
      method: 'POST',
      cookie: bob.cookie,
      body: { title: 'B milestone' },
    })
  ).body.data.id as string;
});
afterAll(() => {
  h.cleanup();
});

const expectHidden = async (path: string, method = 'GET', body?: unknown) => {
  const res = await h.json(path, { method, body, cookie: alice.cookie });
  expect(res.status, `${method} ${path}`).toBe(404);
  expect(res.body.success).toBe(false);
  expect(res.body.error.code).toBe('RESOURCE_NOT_FOUND');
};

describe('workspace A cannot reach workspace B', () => {
  it('workspace endpoints', async () => {
    await expectHidden(`/api/v1/workspaces/${wsB}`);
    await expectHidden(`/api/v1/workspaces/${wsB}`, 'PATCH', { name: 'pwned' });
    await expectHidden(`/api/v1/workspaces/${wsB}`, 'DELETE');
    await expectHidden(`/api/v1/workspaces/${wsB}/members`);
    await expectHidden(`/api/v1/workspaces/${wsB}/members`, 'POST', { userId: alice.id });
    await expectHidden(`/api/v1/workspaces/${wsB}/members/${bob.id}`, 'PATCH', { role: 'member' });
    await expectHidden(`/api/v1/workspaces/${wsB}/invitations`);
    await expectHidden(`/api/v1/workspaces/${wsB}/invitations`, 'POST', {
      email: 'x@example.com',
    });
    await expectHidden(`/api/v1/workspaces/${wsB}/project-categories`);
  });

  it('projects (including private ones)', async () => {
    await expectHidden(`/api/v1/workspaces/${wsB}/projects`);
    await expectHidden(`/api/v1/workspaces/${wsB}/projects`, 'POST', { name: 'Injected' });
    for (const pid of [projectB, privateB]) {
      await expectHidden(`/api/v1/projects/${pid}`);
      await expectHidden(`/api/v1/projects/${pid}`, 'PATCH', { name: 'pwned' });
      await expectHidden(`/api/v1/projects/${pid}`, 'DELETE');
      await expectHidden(`/api/v1/projects/${pid}/members`);
      await expectHidden(`/api/v1/projects/${pid}/members`, 'POST', { userId: alice.id });
    }
  });

  it('tasks, comments, activity and milestones', async () => {
    await expectHidden(`/api/v1/projects/${projectB}/tasks`);
    await expectHidden(`/api/v1/projects/${projectB}/tasks`, 'POST', { title: 'Injected' });
    await expectHidden(`/api/v1/tasks/${taskB}`);
    await expectHidden(`/api/v1/tasks/${taskB}`, 'PATCH', { title: 'pwned' });
    await expectHidden(`/api/v1/tasks/${taskB}`, 'DELETE');
    await expectHidden(`/api/v1/tasks/${taskB}/comments`);
    await expectHidden(`/api/v1/tasks/${taskB}/comments`, 'POST', { body: 'hi' });
    await expectHidden(`/api/v1/tasks/${taskB}/activity`);
    await expectHidden(`/api/v1/tasks/${taskB}/assignees`, 'POST', { userId: alice.id });
    await expectHidden(`/api/v1/projects/${projectB}/milestones`);
    await expectHidden(`/api/v1/milestones/${milestoneB}`);
    await expectHidden(`/api/v1/milestones/${milestoneB}`, 'PATCH', { title: 'pwned' });
  });

  it('cannot move workspace B resources into workspace A through ids', async () => {
    // A task from B cannot be linked to a milestone in A.
    const projectA = await createProject(h, alice, wsA);
    const mA = await h.json(`/api/v1/projects/${projectA}/milestones`, {
      method: 'POST',
      cookie: alice.cookie,
      body: { title: 'A' },
    });
    const link = await h.json(`/api/v1/milestones/${mA.body.data.id}/tasks`, {
      method: 'POST',
      cookie: alice.cookie,
      body: { taskId: taskB },
    });
    expect(link.status).toBe(404);

    // Bob (not in A) cannot be assigned to A's tasks.
    const taskA = await createTask(h, alice, projectA);
    const assign = await h.json(`/api/v1/tasks/${taskA}/assignees`, {
      method: 'POST',
      cookie: alice.cookie,
      body: { userId: bob.id },
    });
    expect(assign.status).toBe(400);

    // Bob (not in A) cannot be added to A's projects.
    const addPm = await h.json(`/api/v1/projects/${projectA}/members`, {
      method: 'POST',
      cookie: alice.cookie,
      body: { userId: bob.id },
    });
    expect(addPm.status).toBe(404);
  });

  it('workspace B data is unchanged', async () => {
    const ws = await h.json(`/api/v1/workspaces/${wsB}`, { cookie: bob.cookie });
    expect(ws.body.data.name).toBe('Workspace B');
    const t = await h.json(`/api/v1/tasks/${taskB}`, { cookie: bob.cookie });
    expect(t.body.data.title).toBe('B task');
    const projects = await h.json(`/api/v1/workspaces/${wsB}/projects`, { cookie: bob.cookie });
    expect(projects.body.meta.total).toBe(2);
  });
});

describe('removing a member revokes access', () => {
  it('removes workspace, project and task access immediately', async () => {
    const carol = await h.signUp({ name: 'Carol' });
    await addMember(h, bob, wsB, carol);
    await h.json(`/api/v1/projects/${privateB}/members`, {
      method: 'POST',
      cookie: bob.cookie,
      body: { userId: carol.id },
    });
    const task = await createTask(h, bob, privateB, { assigneeIds: [carol.id] });
    expect((await h.json(`/api/v1/tasks/${task}`, { cookie: carol.cookie })).status).toBe(200);

    const removed = await h.json(`/api/v1/workspaces/${wsB}/members/${carol.id}`, {
      method: 'DELETE',
      cookie: bob.cookie,
    });
    expect(removed.status).toBe(200);

    for (const path of [
      `/api/v1/workspaces/${wsB}`,
      `/api/v1/projects/${privateB}`,
      `/api/v1/projects/${projectB}`,
      `/api/v1/tasks/${task}`,
    ]) {
      expect((await h.json(path, { cookie: carol.cookie })).status, path).toBe(404);
    }

    // Project memberships and task assignments in that workspace are gone too.
    const pm = await h.json(`/api/v1/projects/${privateB}/members`, { cookie: bob.cookie });
    expect(pm.body.data.map((m: { userId: string }) => m.userId)).not.toContain(carol.id);
    const t = await h.json(`/api/v1/tasks/${task}`, { cookie: bob.cookie });
    expect(t.body.data.assignees).toEqual([]);

    // Re-adding does not silently restore private project access.
    await addMember(h, bob, wsB, carol);
    expect((await h.json(`/api/v1/projects/${privateB}`, { cookie: carol.cookie })).status).toBe(
      404,
    );
  });
});
