import { workspaceInvitation } from '@begin/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestHarness, type TestHarness, type TestUser } from '../helpers/app';
import { addMember, createWorkspace, MISSING_ID } from '../helpers/fixtures';

let h: TestHarness;
let owner: TestUser;
let admin: TestUser;
let member: TestUser;
let outsider: TestUser;
let wsId: string;

beforeAll(async () => {
  h = await createTestHarness();
  owner = await h.signUp({ name: 'Owner' });
  admin = await h.signUp({ name: 'Admin' });
  member = await h.signUp({ name: 'Member' });
  outsider = await h.signUp({ name: 'Outsider' });
  wsId = await createWorkspace(h, owner);
  await addMember(h, owner, wsId, admin, 'admin');
  await addMember(h, owner, wsId, member, 'member');
});
afterAll(() => {
  h.cleanup();
});

const members = (id = wsId) => `/api/v1/workspaces/${id}/members`;
const invitations = (id = wsId) => `/api/v1/workspaces/${id}/invitations`;

describe('members', () => {
  it('lists members with roles for any member', async () => {
    const { status, body } = await h.json(members(), { cookie: member.cookie });
    expect(status).toBe(200);
    const roles = Object.fromEntries(
      body.data.map((m: { userId: string; role: string }) => [m.userId, m.role]),
    );
    expect(roles).toEqual({ [owner.id]: 'owner', [admin.id]: 'admin', [member.id]: 'member' });
  });

  it('notifies a user when they are added', async () => {
    const { body } = await h.json('/api/v1/notifications', { cookie: member.cookie });
    expect(body.data[0]).toMatchObject({
      type: 'workspace_member_added',
      data: { workspaceId: wsId },
      readAt: null,
    });
  });

  it('rejects duplicate membership with 409', async () => {
    const { status } = await h.json(members(), {
      method: 'POST',
      cookie: owner.cookie,
      body: { userId: member.id },
    });
    expect(status).toBe(409);
  });

  it('returns 404 when adding a user that does not exist', async () => {
    const { status, body } = await h.json(members(), {
      method: 'POST',
      cookie: owner.cookie,
      body: { userId: MISSING_ID },
    });
    expect(status).toBe(404);
    expect(body.error.message).toBe('User not found');
  });

  it('forbids plain members from adding members', async () => {
    const { status } = await h.json(members(), {
      method: 'POST',
      cookie: member.cookie,
      body: { userId: outsider.id },
    });
    expect(status).toBe(403);
  });

  it('forbids admins from granting the admin role', async () => {
    const { status } = await h.json(members(), {
      method: 'POST',
      cookie: admin.cookie,
      body: { userId: outsider.id, role: 'admin' },
    });
    expect(status).toBe(403);
  });

  it('rejects a role value outside the enum', async () => {
    const { status } = await h.json(`${members()}/${member.id}`, {
      method: 'PATCH',
      cookie: owner.cookie,
      body: { role: 'superuser' },
    });
    expect(status).toBe(400);
  });

  it('only owners change roles, and the change applies immediately', async () => {
    const ws = await createWorkspace(h, owner, 'Roles');
    const u = await h.signUp();
    await addMember(h, owner, ws, admin, 'admin');
    await addMember(h, owner, ws, u, 'member');

    const byAdmin = await h.json(`${members(ws)}/${u.id}`, {
      method: 'PATCH',
      cookie: admin.cookie,
      body: { role: 'admin' },
    });
    expect(byAdmin.status).toBe(403);

    // As a member, u cannot rename the workspace...
    const before = await h.json(`/api/v1/workspaces/${ws}`, {
      method: 'PATCH',
      cookie: u.cookie,
      body: { name: 'x' },
    });
    expect(before.status).toBe(403);

    const promote = await h.json(`${members(ws)}/${u.id}`, {
      method: 'PATCH',
      cookie: owner.cookie,
      body: { role: 'admin' },
    });
    expect(promote.status).toBe(200);
    expect(promote.body.data.role).toBe('admin');

    // ...and right after promotion they can.
    const after = await h.json(`/api/v1/workspaces/${ws}`, {
      method: 'PATCH',
      cookie: u.cookie,
      body: { name: 'Renamed by new admin' },
    });
    expect(after.status).toBe(200);

    // Demotion also applies immediately.
    await h.json(`${members(ws)}/${u.id}`, {
      method: 'PATCH',
      cookie: owner.cookie,
      body: { role: 'member' },
    });
    const demoted = await h.json(`/api/v1/workspaces/${ws}`, {
      method: 'PATCH',
      cookie: u.cookie,
      body: { name: 'again' },
    });
    expect(demoted.status).toBe(403);
  });

  it('prevents demoting or removing the last owner', async () => {
    const ws = await createWorkspace(h, owner, 'Solo');
    const demote = await h.json(`${members(ws)}/${owner.id}`, {
      method: 'PATCH',
      cookie: owner.cookie,
      body: { role: 'member' },
    });
    expect(demote.status).toBe(409);
    expect(demote.body.error.message).toBe('A workspace must have at least one owner');

    const leave = await h.json(`${members(ws)}/${owner.id}`, {
      method: 'DELETE',
      cookie: owner.cookie,
    });
    expect(leave.status).toBe(409);
  });

  it('allows transferring ownership then stepping down', async () => {
    const ws = await createWorkspace(h, owner, 'Transfer');
    const next = await h.signUp();
    await addMember(h, owner, ws, next);
    expect(
      (
        await h.json(`${members(ws)}/${next.id}`, {
          method: 'PATCH',
          cookie: owner.cookie,
          body: { role: 'owner' },
        })
      ).status,
    ).toBe(200);
    const stepDown = await h.json(`${members(ws)}/${owner.id}`, {
      method: 'PATCH',
      cookie: owner.cookie,
      body: { role: 'member' },
    });
    expect(stepDown.status).toBe(200);
  });

  it('admins remove members but not other admins; members can leave', async () => {
    const ws = await createWorkspace(h, owner, 'Removal');
    const a2 = await h.signUp();
    const m1 = await h.signUp();
    const m2 = await h.signUp();
    await addMember(h, owner, ws, admin, 'admin');
    await addMember(h, owner, ws, a2, 'admin');
    await addMember(h, owner, ws, m1);
    await addMember(h, owner, ws, m2);

    expect(
      (await h.json(`${members(ws)}/${a2.id}`, { method: 'DELETE', cookie: admin.cookie })).status,
    ).toBe(403);
    expect(
      (await h.json(`${members(ws)}/${m2.id}`, { method: 'DELETE', cookie: m1.cookie })).status,
    ).toBe(403);
    expect(
      (await h.json(`${members(ws)}/${m1.id}`, { method: 'DELETE', cookie: admin.cookie })).status,
    ).toBe(200);
    expect(
      (await h.json(`${members(ws)}/${m2.id}`, { method: 'DELETE', cookie: m2.cookie })).status,
    ).toBe(200);
    expect((await h.json(`/api/v1/workspaces/${ws}`, { cookie: m2.cookie })).status).toBe(404);
  });

  it('returns 404 for a non-member target and for outsiders', async () => {
    expect(
      (await h.json(`${members()}/${outsider.id}`, { method: 'DELETE', cookie: owner.cookie }))
        .status,
    ).toBe(404);
    expect((await h.json(members(), { cookie: outsider.cookie })).status).toBe(404);
  });
});

describe('invitations', () => {
  it('creates, lists, and accepts an invitation; only the hash is stored', async () => {
    const invitee = await h.signUp({ email: 'invitee@example.com' });
    const created = await h.json(invitations(), {
      method: 'POST',
      cookie: admin.cookie,
      body: { email: 'INVITEE@example.com' },
    });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      email: 'invitee@example.com',
      role: 'member',
      status: 'pending',
      invitedById: admin.id,
    });
    const token = created.body.data.token as string;
    expect(token.length).toBeGreaterThanOrEqual(32);
    expect(created.body.data).not.toHaveProperty('tokenHash');

    const [stored] = await h.db
      .select()
      .from(workspaceInvitation)
      .where(eq(workspaceInvitation.id, created.body.data.id as string));
    expect(stored?.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(stored?.tokenHash).not.toBe(token);

    const list = await h.json(invitations(), { cookie: owner.cookie });
    expect(list.body.data.map((i: { id: string }) => i.id)).toContain(created.body.data.id);
    expect(list.body.data[0]).not.toHaveProperty('token');

    const notif = await h.json('/api/v1/notifications', { cookie: invitee.cookie });
    expect(notif.body.data[0]).toMatchObject({ type: 'workspace_invitation' });
    expect(JSON.stringify(notif.body.data[0])).not.toContain(token);

    const accepted = await h.json('/api/v1/invitations/accept', {
      method: 'POST',
      cookie: invitee.cookie,
      body: { token },
    });
    expect(accepted.status).toBe(200);
    expect(accepted.body.data).toEqual({ workspaceId: wsId, role: 'member' });
    expect((await h.json(`/api/v1/workspaces/${wsId}`, { cookie: invitee.cookie })).status).toBe(
      200,
    );

    const reuse = await h.json('/api/v1/invitations/accept', {
      method: 'POST',
      cookie: invitee.cookie,
      body: { token },
    });
    expect(reuse.status).toBe(404);
  });

  it('rejects acceptance by a user with a different email', async () => {
    const created = await h.json(invitations(), {
      method: 'POST',
      cookie: owner.cookie,
      body: { email: 'someone-else@example.com' },
    });
    const { status, body } = await h.json('/api/v1/invitations/accept', {
      method: 'POST',
      cookie: outsider.cookie,
      body: { token: created.body.data.token },
    });
    expect(status).toBe(403);
    expect(body.error.code).toBe('FORBIDDEN');
    expect((await h.json(`/api/v1/workspaces/${wsId}`, { cookie: outsider.cookie })).status).toBe(
      404,
    );
  });

  it('rejects an unknown token with 404', async () => {
    const { status } = await h.json('/api/v1/invitations/accept', {
      method: 'POST',
      cookie: outsider.cookie,
      body: { token: 'x'.repeat(43) },
    });
    expect(status).toBe(404);
  });

  it('rejects an expired invitation and lets a new one replace it', async () => {
    const u = await h.signUp({ email: 'late@example.com' });
    const created = await h.json(invitations(), {
      method: 'POST',
      cookie: owner.cookie,
      body: { email: 'late@example.com' },
    });
    await h.db
      .update(workspaceInvitation)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(workspaceInvitation.id, created.body.data.id as string));

    const expired = await h.json('/api/v1/invitations/accept', {
      method: 'POST',
      cookie: u.cookie,
      body: { token: created.body.data.token },
    });
    expect(expired.status).toBe(404);

    const again = await h.json(invitations(), {
      method: 'POST',
      cookie: owner.cookie,
      body: { email: 'late@example.com' },
    });
    expect(again.status).toBe(201);
  });

  it('rejects a second pending invitation and inviting an existing member', async () => {
    await h.json(invitations(), {
      method: 'POST',
      cookie: owner.cookie,
      body: { email: 'twice@example.com' },
    });
    const dup = await h.json(invitations(), {
      method: 'POST',
      cookie: owner.cookie,
      body: { email: 'twice@example.com' },
    });
    expect(dup.status).toBe(409);

    const existing = await h.json(invitations(), {
      method: 'POST',
      cookie: owner.cookie,
      body: { email: member.email },
    });
    expect(existing.status).toBe(409);
  });

  it('revokes invitations and scopes revocation to the workspace', async () => {
    const created = await h.json(invitations(), {
      method: 'POST',
      cookie: owner.cookie,
      body: { email: 'revoke-me@example.com' },
    });
    const invId = created.body.data.id as string;

    // Same invitation id through a different workspace the caller owns: not found.
    const otherWs = await createWorkspace(h, owner, 'Other');
    const crossWs = await h.json(`${invitations(otherWs)}/${invId}`, {
      method: 'DELETE',
      cookie: owner.cookie,
    });
    expect(crossWs.status).toBe(404);

    const revoked = await h.json(`${invitations()}/${invId}`, {
      method: 'DELETE',
      cookie: admin.cookie,
    });
    expect(revoked.status).toBe(200);
    const again = await h.json(`${invitations()}/${invId}`, {
      method: 'DELETE',
      cookie: admin.cookie,
    });
    expect(again.status).toBe(404);
  });

  it('forbids members from managing invitations and admins from inviting admins', async () => {
    expect((await h.json(invitations(), { cookie: member.cookie })).status).toBe(403);
    const asAdmin = await h.json(invitations(), {
      method: 'POST',
      cookie: admin.cookie,
      body: { email: 'new-admin@example.com', role: 'admin' },
    });
    expect(asAdmin.status).toBe(403);
    const invalid = await h.json(invitations(), {
      method: 'POST',
      cookie: owner.cookie,
      body: { email: 'not-an-email' },
    });
    expect(invalid.status).toBe(400);
  });
});
