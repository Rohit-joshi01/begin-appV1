/**
 * Likes on feed posts: only posts the liker can see, and the post's creator is told once per
 * person who likes it.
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
let fan: TestUser;
let workspaceId: string;
let projectId: string;
let askId: string;

type Kind = 'venture' | 'ask';
const like = (who: TestUser, kind: Kind, targetId: string) =>
  h.json('/api/v1/likes', { method: 'PUT', cookie: who.cookie, body: { kind, targetId } });
const unlike = (who: TestUser, kind: Kind, targetId: string) =>
  h.json(`/api/v1/likes/${kind}/${targetId}`, { method: 'DELETE', cookie: who.cookie });
const likes = async (who: TestUser) => {
  const res = await h.json('/api/v1/likes', { cookie: who.cookie });
  expect(res.status).toBe(200);
  return (res.body.data as { kind: string; targetId: string }[]).map(
    (l) => `${l.kind}:${l.targetId}`,
  );
};
const likeNotes = async (who: TestUser) => {
  const res = await h.json('/api/v1/notifications', { cookie: who.cookie });
  expect(res.status).toBe(200);
  return (
    res.body.data as { type: string; title: string; data: Record<string, string> | null }[]
  ).filter((n) => n.type === 'post_liked');
};

beforeAll(async () => {
  h = await createTestHarness();
  owner = await createPerson(h, 'Owner Liked');
  fan = await createPerson(h, 'Fan Liker');
  workspaceId = await createWorkspace(h, owner, 'Washr');
  projectId = await createProject(h, owner, workspaceId, { name: 'Washr' });
  askId = await createTask(h, owner, projectId, { title: 'Design the app', status: 'todo' });
});

afterAll(() => {
  h.cleanup();
});

describe('likes', () => {
  it("refuses a like on a post the liker can't see", async () => {
    expect((await like(fan, 'venture', projectId)).status).toBe(404);
    expect((await like(fan, 'ask', askId)).status).toBe(404);
    expect((await like(fan, 'ask', MISSING_ID)).status).toBe(404);
    expect(await likeNotes(owner)).toEqual([]);
  });

  it('notifies the creator when someone likes their public venture or ask', async () => {
    const pub = await h.json(`/api/v1/projects/${projectId}`, {
      method: 'PATCH',
      cookie: owner.cookie,
      body: { visibility: 'public' },
    });
    expect(pub.status).toBe(200);

    const res = await like(fan, 'ask', askId);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ kind: 'ask', targetId: askId });
    expect((await like(fan, 'venture', projectId)).status).toBe(200);
    expect(await likes(fan)).toEqual([`venture:${projectId}`, `ask:${askId}`]);

    const notes = await likeNotes(owner);
    expect(notes.map((n) => n.title).sort()).toEqual([
      'Fan Liker liked Washr',
      'Fan Liker liked your ask: Design the app',
    ]);
    expect(notes.find((n) => n.data?.kind === 'ask')?.data).toMatchObject({
      targetId: askId,
      actorId: fan.id,
      ventureId: projectId,
      workspaceId,
    });
  });

  it('notifies once per person, however often they like again', async () => {
    expect((await like(fan, 'ask', askId)).status).toBe(200);
    expect((await unlike(fan, 'ask', askId)).status).toBe(200);
    expect(await likes(fan)).toEqual([`venture:${projectId}`]);
    expect((await unlike(fan, 'ask', askId)).status).toBe(200);
    expect((await like(fan, 'ask', askId)).status).toBe(200);
    expect((await likeNotes(owner)).filter((n) => n.data?.kind === 'ask')).toHaveLength(1);
  });

  it('does not notify you about liking your own post', async () => {
    expect((await like(owner, 'ask', askId)).status).toBe(200);
    expect(await likes(owner)).toEqual([`ask:${askId}`]);
    expect(await likeNotes(owner)).toHaveLength(2);
    expect(await likeNotes(fan)).toEqual([]);
  });

  it('skips the notification when the creator turned likes off', async () => {
    const other = await createPerson(h, 'Quiet Liker');
    const pref = await h.json('/api/v1/notifications/preferences', {
      method: 'PUT',
      cookie: owner.cookie,
      body: { preferences: [{ type: 'post_liked', inApp: false }] },
    });
    expect(pref.status).toBe(200);
    expect((await like(other, 'venture', projectId)).status).toBe(200);
    expect(await likeNotes(owner)).toHaveLength(2);
  });

  it('requires a session', async () => {
    expect((await h.json('/api/v1/likes')).status).toBe(401);
  });
});
