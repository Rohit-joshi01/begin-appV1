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
  const invite = (by: TestUser, email: string, ws = wsId, role?: string) =>
    h.json(invitations(ws), { method: 'POST', cookie: by.cookie, body: { email, role } });
  const received = async (user: TestUser) =>
    (await h.json('/api/v1/invitations', { cookie: user.cookie })).body.data as {
      id: string;
      workspaceName: string;
    }[];
  const answer = (user: TestUser, id: string, how: 'accept' | 'decline') =>
    h.json(`/api/v1/invitations/${id}/${how}`, { method: 'POST', cookie: user.cookie });
  const canSee = async (user: TestUser, ws = wsId) =>
    (await h.json(`/api/v1/workspaces/${ws}`, { cookie: user.cookie })).status === 200;

  it('reaches the invited person, who joins by accepting; nobody handles a code', async () => {
    const ws = await createWorkspace(h, owner, 'Washr');
    const invitee = await h.signUp({ email: 'invitee@example.com' });
    const created = await invite(owner, ' INVITEE@example.com ', ws);
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      email: 'invitee@example.com',
      role: 'member',
      status: 'pending',
      invitedById: owner.id,
    });
    expect(JSON.stringify(created.body)).not.toMatch(/token/i);
    const id = created.body.data.id as string;
    const sent = await h.json(invitations(ws), { cookie: owner.cookie });
    expect(sent.body.data.map((i: { id: string }) => i.id)).toEqual([id]);
    expect(await canSee(invitee, ws)).toBe(false);

    expect(await received(invitee)).toEqual([
      expect.objectContaining({
        id,
        workspaceId: ws,
        workspaceName: 'Washr',
        invitedBy: { userId: owner.id, name: 'Owner' },
        role: 'member',
      }),
    ]);
    const news = async () =>
      (await h.json('/api/v1/notifications', { cookie: invitee.cookie })).body.data[0];
    expect(await news()).toMatchObject({
      type: 'workspace_invitation',
      title: 'Owner invited you to join Washr',
      data: { workspaceId: ws, invitationId: id },
      readAt: null,
    });

    const accepted = await answer(invitee, id, 'accept');
    expect(accepted.status).toBe(200);
    expect(accepted.body.data).toEqual({ workspaceId: ws, role: 'member' });
    expect(await canSee(invitee, ws)).toBe(true);
    expect((await news()).readAt).not.toBeNull();
    expect(await received(invitee)).toEqual([]);
    expect((await answer(invitee, id, 'accept')).status).toBe(404);
    expect((await h.json(invitations(ws), { cookie: owner.cookie })).body.data).toEqual([]);
  });

  it('says so when nobody uses the email, and creates nothing', async () => {
    const before = await h.db.select().from(workspaceInvitation);
    const { status, body } = await invite(owner, 'nobody@example.com');
    expect(status).toBe(400);
    const message = 'Nobody on Begin uses this email. Ask them to join first, then invite them.';
    expect(body.error).toMatchObject({ message, details: [{ path: 'email', message }] });
    expect(await h.db.select().from(workspaceInvitation)).toHaveLength(before.length);
  });

  it('treats people who blocked the inviter as not there', async () => {
    const u = await h.signUp();
    const blocked = await h.json('/api/v1/blocks', {
      method: 'POST',
      cookie: u.cookie,
      body: { userId: owner.id },
    });
    expect(blocked.status).toBeLessThan(300);
    expect((await invite(owner, u.email)).body.error.message).toMatch(/^Nobody on Begin/);
    expect(await received(u)).toEqual([]);
  });

  it('can be seen and answered only by the invited person', async () => {
    const u = await h.signUp();
    const id = (await invite(owner, u.email)).body.data.id as string;
    // Not by a stranger, and not by the inviter on their behalf.
    for (const other of [outsider, owner]) {
      expect((await received(other)).map((i) => i.id)).not.toContain(id);
      expect((await answer(other, id, 'accept')).status).toBe(404);
      expect((await answer(other, id, 'decline')).status).toBe(404);
    }
    expect(await canSee(outsider)).toBe(false);
    expect((await h.json(`/api/v1/invitations/${id}/accept`, { method: 'POST' })).status).toBe(401);
    expect((await answer(u, MISSING_ID, 'accept')).status).toBe(404);
    expect((await answer(u, id, 'accept')).status).toBe(200);
  });

  it('accepts once, even when pressed twice at the same time', async () => {
    const u = await h.signUp();
    const id = (await invite(owner, u.email)).body.data.id as string;
    const answers = await Promise.all([answer(u, id, 'accept'), answer(u, id, 'accept')]);
    expect(answers.map((a) => a.status).sort()).toEqual([200, 404]);
  });

  it('can be declined, and sent again after that', async () => {
    const u = await h.signUp();
    const id = (await invite(owner, u.email)).body.data.id as string;
    expect((await answer(u, id, 'decline')).body.data).toEqual({ declined: true });
    expect(await received(u)).toEqual([]);
    expect((await answer(u, id, 'accept')).status).toBe(404);
    expect(await canSee(u)).toBe(false);
    expect((await invite(owner, u.email)).status).toBe(201);
  });

  it('rejects an expired invitation and lets a new one replace it', async () => {
    const u = await h.signUp();
    const id = (await invite(owner, u.email)).body.data.id as string;
    await h.db
      .update(workspaceInvitation)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(workspaceInvitation.id, id));
    expect(await received(u)).toEqual([]);
    expect((await answer(u, id, 'accept')).status).toBe(404);
    expect((await invite(owner, u.email)).status).toBe(201);
  });

  it('rejects a second open invitation and inviting someone on the team', async () => {
    const u = await h.signUp();
    await invite(owner, u.email);
    const twice = await invite(owner, u.email);
    expect(twice.status).toBe(409);
    expect(twice.body.error.message).toBe("They are already invited and haven't answered yet");
    const existing = await invite(owner, member.email);
    expect(existing.status).toBe(409);
    expect(existing.body.error.message).toBe('They are already on the team');
  });

  it('can be withdrawn, only through its own workspace', async () => {
    const u = await h.signUp();
    const id = (await invite(owner, u.email)).body.data.id as string;
    const withdraw = (ws: string, by: TestUser) =>
      h.json(`${invitations(ws)}/${id}`, { method: 'DELETE', cookie: by.cookie });

    // Same invitation id through a different workspace the caller owns: not found.
    const otherWs = await createWorkspace(h, owner, 'Other');
    expect((await withdraw(otherWs, owner)).status).toBe(404);
    expect((await withdraw(wsId, admin)).status).toBe(200);
    expect((await withdraw(wsId, admin)).status).toBe(404);
    expect(await received(u)).toEqual([]);
    expect((await answer(u, id, 'accept')).status).toBe(404);
  });

  it('forbids members from managing invitations and admins from inviting admins', async () => {
    expect((await h.json(invitations(), { cookie: member.cookie })).status).toBe(403);
    expect((await invite(member, outsider.email)).status).toBe(403);
    expect((await invite(admin, outsider.email, wsId, 'admin')).status).toBe(403);
    expect((await invite(owner, 'not-an-email')).status).toBe(400);
  });
});
