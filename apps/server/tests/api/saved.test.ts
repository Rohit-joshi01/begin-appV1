/**
 * Saved posts are kept per account. Listing re-checks access: teammates see their own
 * ventures and asks, everyone sees what is on Explore, and nothing else leaks through a save.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestHarness, type TestHarness, type TestUser } from '../helpers/app';
import {
  createPerson,
  createProject,
  createTask,
  createWorkspace,
  MISSING_ID,
} from '../helpers/fixtures';

let h: TestHarness;
let owner: TestUser;
let stranger: TestUser;
let projectId: string;
let openAsk: string;
let closedAsk: string;

const save = (who: TestUser, kind: 'venture' | 'ask', targetId: string) =>
  h.json('/api/v1/saved', { method: 'PUT', cookie: who.cookie, body: { kind, targetId } });
const unsave = (who: TestUser, kind: 'venture' | 'ask', targetId: string) =>
  h.json(`/api/v1/saved/${kind}/${targetId}`, { method: 'DELETE', cookie: who.cookie });
const list = async (who: TestUser) => {
  const res = await h.json('/api/v1/saved', { cookie: who.cookie });
  expect(res.status).toBe(200);
  return res.body.data as {
    kind: string;
    targetId: string;
    title: string;
    ventureName: string;
    workspaceId: string | null;
    open: boolean | null;
  }[];
};
const setVisibility = async (visibility: 'public' | 'workspace') => {
  const res = await h.json(`/api/v1/projects/${projectId}`, {
    method: 'PATCH',
    cookie: owner.cookie,
    body: { visibility },
  });
  expect(res.status).toBe(200);
};

beforeAll(async () => {
  h = await createTestHarness();
  owner = await createPerson(h, 'Owner Saver');
  stranger = await createPerson(h, 'Stranger Saver');
  const workspaceId = await createWorkspace(h, owner, 'Washr');
  projectId = await createProject(h, owner, workspaceId, { name: 'Washr' });
  openAsk = await createTask(h, owner, projectId, { title: 'Design the app', status: 'todo' });
  closedAsk = await createTask(h, owner, projectId, { title: 'Old ask', status: 'done' });
});

afterAll(() => {
  h.cleanup();
});

describe('saved posts', () => {
  it("keeps a teammate's saves of their own venture and asks, closed ones included", async () => {
    for (const [kind, id] of [
      ['venture', projectId],
      ['ask', openAsk],
      ['ask', closedAsk],
    ] as const) {
      expect((await save(owner, kind, id)).status).toBe(200);
    }
    const items = await list(owner);
    expect(items.map((i) => i.targetId)).toEqual([closedAsk, openAsk, projectId]);
    expect(items[0]).toMatchObject({ title: 'Old ask', open: false, ventureName: 'Washr' });
    expect(items.every((i) => i.workspaceId !== null)).toBe(true);
  });

  it("refuses to save another team's venture until it is on Explore", async () => {
    expect((await save(stranger, 'venture', projectId)).status).toBe(404);
    expect((await save(stranger, 'ask', openAsk)).status).toBe(404);
    expect((await save(stranger, 'ask', MISSING_ID)).status).toBe(404);
  });

  it("saves another team's public posts, showing only what Explore shows", async () => {
    await setVisibility('public');
    expect((await save(stranger, 'venture', projectId)).status).toBe(200);
    const saved = await save(stranger, 'ask', openAsk);
    expect(saved.body.data).toMatchObject({ kind: 'ask', open: true, workspaceId: null });
    // A closed call is not on Explore, so it cannot be saved from outside the team.
    expect((await save(stranger, 'ask', closedAsk)).status).toBe(404);
    // Saving twice keeps one save.
    expect((await save(stranger, 'ask', openAsk)).status).toBe(200);
    expect((await list(stranger)).map((i) => i.targetId)).toEqual([openAsk, projectId]);

    // Off Explore again: the saves stop showing (and come back if it returns).
    await setVisibility('workspace');
    expect(await list(stranger)).toEqual([]);
    await setVisibility('public');
    expect(await list(stranger)).toHaveLength(2);
  });

  it('removes saves, and drops deleted posts from the list', async () => {
    expect((await unsave(stranger, 'venture', projectId)).status).toBe(200);
    expect((await unsave(stranger, 'venture', projectId)).status).toBe(200);
    expect((await list(stranger)).map((i) => i.targetId)).toEqual([openAsk]);

    const gone = await h.json(`/api/v1/tasks/${openAsk}`, {
      method: 'DELETE',
      cookie: owner.cookie,
    });
    expect(gone.status).toBe(200);
    expect(await list(stranger)).toEqual([]);
    expect((await list(owner)).map((i) => i.targetId)).toEqual([closedAsk, projectId]);
  });

  it('needs a session', async () => {
    expect((await h.json('/api/v1/saved')).status).toBe(401);
  });
});
