import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { notificationsService } from '../../src/modules/notifications';
import { createTestHarness, type TestHarness, type TestUser } from '../helpers/app';
import { MISSING_ID } from '../helpers/fixtures';

let h: TestHarness;
let alice: TestUser;
let bob: TestUser;

beforeAll(async () => {
  h = await createTestHarness();
  alice = await h.signUp();
  bob = await h.signUp();
});
afterAll(() => {
  h.cleanup();
});

const seed = (userId: string, n: number) =>
  Promise.all(
    Array.from({ length: n }, (_, i) =>
      notificationsService.notify(h.db, {
        userId,
        type: 'task_assigned',
        title: `Task ${i}`,
        data: { taskId: String(i) },
      }),
    ),
  );

describe('notifications', () => {
  it('lists only the caller’s notifications with pagination', async () => {
    await seed(alice.id, 3);
    await seed(bob.id, 1);
    const { status, body } = await h.json('/api/v1/notifications?pageSize=2', {
      cookie: alice.cookie,
    });
    expect(status).toBe(200);
    expect(body.meta).toEqual({ page: 1, pageSize: 2, total: 3, totalPages: 2 });
    expect(body.data).toHaveLength(2);
  });

  it('marks one as read, scoped to the owner (IDOR)', async () => {
    const list = await h.json('/api/v1/notifications', { cookie: alice.cookie });
    const id = list.body.data[0].id as string;

    const asBob = await h.json(`/api/v1/notifications/${id}/read`, {
      method: 'POST',
      cookie: bob.cookie,
    });
    expect(asBob.status).toBe(404);

    const asAlice = await h.json(`/api/v1/notifications/${id}/read`, {
      method: 'POST',
      cookie: alice.cookie,
    });
    expect(asAlice.status).toBe(200);
    expect(asAlice.body.data.readAt).not.toBeNull();

    const unread = await h.json('/api/v1/notifications?unreadOnly=true', { cookie: alice.cookie });
    expect(unread.body.meta.total).toBe(2);
  });

  it('returns 404 for an unknown notification', async () => {
    const res = await h.json(`/api/v1/notifications/${MISSING_ID}/read`, {
      method: 'POST',
      cookie: alice.cookie,
    });
    expect(res.status).toBe(404);
  });

  it('marks all as read without touching other users', async () => {
    const res = await h.json('/api/v1/notifications/read-all', {
      method: 'POST',
      cookie: alice.cookie,
    });
    expect(res.body.data).toEqual({ updated: 2 });
    const bobUnread = await h.json('/api/v1/notifications?unreadOnly=true', { cookie: bob.cookie });
    expect(bobUnread.body.meta.total).toBe(1);
  });

  it('returns default preferences and stores updates', async () => {
    const defaults = await h.json('/api/v1/notifications/preferences', { cookie: alice.cookie });
    expect(defaults.body.data).toContainEqual({ type: 'task_assigned', inApp: true, email: false });

    const updated = await h.json('/api/v1/notifications/preferences', {
      method: 'PUT',
      cookie: alice.cookie,
      body: { preferences: [{ type: 'task_assigned', inApp: false }] },
    });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toContainEqual({ type: 'task_assigned', inApp: false, email: false });

    const second = await h.json('/api/v1/notifications/preferences', {
      method: 'PUT',
      cookie: alice.cookie,
      body: { preferences: [{ type: 'task_assigned', email: true }] },
    });
    expect(second.body.data).toContainEqual({ type: 'task_assigned', inApp: false, email: true });
  });

  it('suppresses in-app notifications the user turned off', async () => {
    const before = await h.json('/api/v1/notifications', { cookie: alice.cookie });
    const result = await notificationsService.notify(h.db, {
      userId: alice.id,
      type: 'task_assigned',
      title: 'muted',
    });
    expect(result).toBeNull();
    const after = await h.json('/api/v1/notifications', { cookie: alice.cookie });
    expect(after.body.meta.total).toBe(before.body.meta.total);
  });

  it('rejects invalid preference payloads', async () => {
    for (const body of [
      { preferences: [] },
      { preferences: [{ type: 'task_assigned' }] },
      { preferences: [{ type: 'unknown', inApp: true }] },
      {
        preferences: [
          { type: 'task_assigned', inApp: true },
          { type: 'task_assigned', inApp: false },
        ],
      },
    ]) {
      const res = await h.json('/api/v1/notifications/preferences', {
        method: 'PUT',
        cookie: alice.cookie,
        body,
      });
      expect(res.status).toBe(400);
    }
  });
});
