import { expect } from 'vitest';
import type { TestHarness, TestUser } from './app';

/** Creates a workspace as `owner` and returns its id. */
export async function createWorkspace(h: TestHarness, owner: TestUser, name = 'Acme') {
  const { status, body } = await h.json('/api/v1/workspaces', {
    method: 'POST',
    cookie: owner.cookie,
    body: { name },
  });
  expect(status).toBe(201);
  return body.data.id as string;
}

/** Adds `user` to the workspace with `role`, acting as `owner`. */
export async function addMember(
  h: TestHarness,
  owner: TestUser,
  workspaceId: string,
  user: TestUser,
  role: 'admin' | 'member' = 'member',
) {
  const { status } = await h.json(`/api/v1/workspaces/${workspaceId}/members`, {
    method: 'POST',
    cookie: owner.cookie,
    body: { userId: user.id, role },
  });
  expect(status).toBe(201);
}

export async function createProject(
  h: TestHarness,
  actor: TestUser,
  workspaceId: string,
  body: Record<string, unknown> = {},
) {
  const res = await h.json(`/api/v1/workspaces/${workspaceId}/projects`, {
    method: 'POST',
    cookie: actor.cookie,
    body: { name: `Project ${crypto.randomUUID().slice(0, 6)}`, ...body },
  });
  expect(res.status).toBe(201);
  return res.body.data.id as string;
}

export async function createTask(
  h: TestHarness,
  actor: TestUser,
  projectId: string,
  body: Record<string, unknown> = {},
) {
  const res = await h.json(`/api/v1/projects/${projectId}/tasks`, {
    method: 'POST',
    cookie: actor.cookie,
    body: { title: `Task ${crypto.randomUUID().slice(0, 6)}`, ...body },
  });
  expect(res.status).toBe(201);
  return res.body.data.id as string;
}

export const MISSING_ID = '00000000-0000-4000-8000-000000000000';

/** Signs up a user and completes onboarding (a profile), so others can message them. */
export async function createPerson(h: TestHarness, name?: string): Promise<TestUser> {
  const person = await h.signUp(name ? { name } : {});
  const { status } = await h.json('/api/v1/profiles/me', {
    method: 'POST',
    cookie: person.cookie,
    body: { username: `u_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}` },
  });
  expect(status).toBe(201);
  return person;
}

/** Connects `a` and `b` (a sends the request, b accepts), as People does. */
export async function connect(h: TestHarness, a: TestUser, b: TestUser): Promise<void> {
  const sent = await h.json('/api/v1/connections', {
    method: 'POST',
    cookie: a.cookie,
    body: { userId: b.id },
  });
  if (sent.status === 409) return; // Already connected.
  expect([200, 201]).toContain(sent.status);
  if (sent.body.data.status === 'accepted') return;
  const accepted = await h.json(`/api/v1/connections/${sent.body.data.id as string}/accept`, {
    method: 'POST',
    cookie: b.cookie,
  });
  expect(accepted.status).toBe(200);
}

/**
 * Opens (or reuses) the direct conversation between `a` and `b`; returns its id. The two are
 * connected first, so it is an ordinary conversation rather than a message request; use
 * `openRequest` for one between strangers.
 */
export async function openDirect(h: TestHarness, a: TestUser, b: TestUser): Promise<string> {
  await connect(h, a, b);
  return openRequest(h, a, b);
}

/** Opens the direct conversation from `a` to `b` without connecting them first. */
export async function openRequest(h: TestHarness, a: TestUser, b: TestUser): Promise<string> {
  const res = await h.json('/api/v1/conversations/direct', {
    method: 'POST',
    cookie: a.cookie,
    body: { userId: b.id },
  });
  expect([200, 201]).toContain(res.status);
  return res.body.data.id as string;
}
