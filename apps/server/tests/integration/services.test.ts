/**
 * Service and repository behaviour against a real database, without HTTP.
 */
import {
  projectMember,
  task,
  taskAssignee,
  user,
  workspace,
  workspaceInvitation,
  workspaceMember,
} from '@begin/db';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppError } from '../../src/lib/errors';
import * as membershipsRepo from '../../src/modules/memberships/memberships.repository';
import { membershipsService } from '../../src/modules/memberships';
import * as notificationsRepo from '../../src/modules/notifications/notifications.repository';
import { projectsService } from '../../src/modules/projects';
import { tasksService } from '../../src/modules/tasks';
import { usersService } from '../../src/modules/users';
import { workspacesService } from '../../src/modules/workspaces';
import * as workspacesRepo from '../../src/modules/workspaces/workspaces.repository';
import { createTestDatabase, type TestDatabase } from '../helpers/db';
import {
  insertProjectWith,
  insertTaskWith,
  insertUser,
  insertWorkspaceWith,
} from '../helpers/seed';

let t: TestDatabase;
beforeAll(async () => {
  t = await createTestDatabase();
});
afterAll(() => {
  t.cleanup();
});

async function expectAppError(p: Promise<unknown>, status: number) {
  const error = await p.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(AppError);
  expect((error as AppError).status).toBe(status);
}

describe('workspace CRUD through services', () => {
  it('creates, reads, updates and deletes', async () => {
    const owner = await insertUser(t.db);
    const created = await workspacesService.createWorkspace(t.db, owner, { name: 'CRUD Co' });
    expect(created).toMatchObject({ name: 'CRUD Co', slug: 'crud-co', role: 'owner' });

    const read = await workspacesService.getWorkspace(t.db, owner, created.id);
    expect(read.id).toBe(created.id);

    const updated = await workspacesService.updateWorkspace(t.db, owner, created.id, {
      description: 'Now with description',
    });
    expect(updated.description).toBe('Now with description');
    expect(updated.updatedAt.getTime()).toBeGreaterThanOrEqual(created.updatedAt.getTime());

    await workspacesService.deleteWorkspace(t.db, owner, created.id);
    expect(await t.db.select().from(workspace).where(eq(workspace.id, created.id))).toHaveLength(0);
  });

  it('returns 409 when updating to a taken slug', async () => {
    const owner = await insertUser(t.db);
    await workspacesService.createWorkspace(t.db, owner, { name: 'A', slug: 'slug-a' });
    const b = await workspacesService.createWorkspace(t.db, owner, { name: 'B', slug: 'slug-b' });
    await expectAppError(
      workspacesService.updateWorkspace(t.db, owner, b.id, { slug: 'slug-a' }),
      409,
    );
  });

  it('propagates non-constraint database errors instead of masking them', async () => {
    const owner = await insertUser(t.db);
    const spy = vi
      .spyOn(workspacesRepo, 'insertWithOwner')
      .mockRejectedValueOnce(new Error('connection reset'));
    await expect(workspacesService.createWorkspace(t.db, owner, { name: 'Boom' })).rejects.toThrow(
      'connection reset',
    );
    spy.mockRestore();
  });
});

describe('transactions', () => {
  it('roll back workspace creation if adding the owner fails', async () => {
    const before = await t.db.select().from(workspace);
    await expect(
      t.db.transaction((tx) =>
        workspacesRepo.insertWithOwner(
          tx,
          { name: 'Orphan', slug: 'orphan-ws', description: null },
          crypto.randomUUID(), // missing user: membership insert violates the FK
        ),
      ),
    ).rejects.toThrow();
    const after = await t.db.select().from(workspace);
    expect(after).toHaveLength(before.length);
    expect(after.find((w) => w.slug === 'orphan-ws')).toBeUndefined();
  });

  it('roll back every write in a failed transaction', async () => {
    const owner = await insertUser(t.db);
    const wsId = await insertWorkspaceWith(t.db, owner);
    const pid = await insertProjectWith(t.db, wsId, owner);
    await expect(
      t.db.transaction(async (tx) => {
        await tx.insert(task).values({ projectId: pid, title: 'rolled back' });
        throw new Error('abort');
      }),
    ).rejects.toThrow('abort');
    const rows = await t.db.select().from(task).where(eq(task.title, 'rolled back'));
    expect(rows).toHaveLength(0);
  });

  it('remove a member together with their project and task access', async () => {
    const owner = await insertUser(t.db);
    const leaver = await insertUser(t.db);
    const wsId = await insertWorkspaceWith(t.db, owner);
    await t.db.insert(workspaceMember).values({ workspaceId: wsId, userId: leaver });
    const pid = await insertProjectWith(t.db, wsId, owner);
    await t.db.insert(projectMember).values({ projectId: pid, userId: leaver });
    const tid = await insertTaskWith(t.db, pid, leaver);

    // The same user in another workspace keeps access there.
    const otherWs = await insertWorkspaceWith(t.db, owner);
    await t.db.insert(workspaceMember).values({ workspaceId: otherWs, userId: leaver });
    const otherProject = await insertProjectWith(t.db, otherWs, owner);
    await t.db.insert(projectMember).values({ projectId: otherProject, userId: leaver });

    await membershipsService.removeMember(t.db, owner, wsId, leaver);

    expect(
      await t.db
        .select()
        .from(projectMember)
        .where(and(eq(projectMember.projectId, pid), eq(projectMember.userId, leaver))),
    ).toHaveLength(0);
    expect(await t.db.select().from(taskAssignee).where(eq(taskAssignee.taskId, tid))).toHaveLength(
      0,
    );
    expect(
      await t.db
        .select()
        .from(projectMember)
        .where(and(eq(projectMember.projectId, otherProject), eq(projectMember.userId, leaver))),
    ).toHaveLength(1);
  });

  it('roll back member removal entirely if a step fails', async () => {
    const owner = await insertUser(t.db);
    const leaver = await insertUser(t.db);
    const wsId = await insertWorkspaceWith(t.db, owner);
    await t.db.insert(workspaceMember).values({ workspaceId: wsId, userId: leaver });
    const pid = await insertProjectWith(t.db, wsId, owner);
    await t.db.insert(projectMember).values({ projectId: pid, userId: leaver });

    await expect(
      t.db.transaction(async (tx) => {
        await membershipsRepo.removeMemberAndAccess(tx, wsId, leaver);
        throw new Error('fail after removal');
      }),
    ).rejects.toThrow('fail after removal');

    expect(
      await t.db
        .select()
        .from(workspaceMember)
        .where(and(eq(workspaceMember.workspaceId, wsId), eq(workspaceMember.userId, leaver))),
    ).toHaveLength(1);
    expect(
      await t.db.select().from(projectMember).where(eq(projectMember.userId, leaver)),
    ).toHaveLength(1);
  });
});

describe('service-level authorization', () => {
  it('does not trust client-supplied workspace ids for projects', async () => {
    const alice = await insertUser(t.db);
    const bob = await insertUser(t.db);
    const wsBob = await insertWorkspaceWith(t.db, bob);
    await expectAppError(
      projectsService.createProject(t.db, alice, wsBob, { name: 'sneaky' }),
      404,
    );
  });

  it('rejects task updates from users outside the project', async () => {
    const owner = await insertUser(t.db);
    const stranger = await insertUser(t.db);
    const wsId = await insertWorkspaceWith(t.db, owner);
    const pid = await insertProjectWith(t.db, wsId, owner);
    const tid = await insertTaskWith(t.db, pid);
    await expectAppError(tasksService.updateTask(t.db, stranger, tid, { title: 'x' }), 404);
  });

  it('checks invitation expiry against the supplied clock', async () => {
    const owner = await insertUser(t.db);
    const wsId = await insertWorkspaceWith(t.db, owner);
    const invitee = { id: await insertUser(t.db), email: 'clock@example.com' };
    await t.db.update(user).set({ email: invitee.email }).where(eq(user.id, invitee.id));
    const issued = new Date('2026-01-01T00:00:00Z');
    const inv = await membershipsService.createInvitation(
      t.db,
      owner,
      wsId,
      { email: 'clock@example.com', role: 'member' },
      issued,
    );
    const after = (days: number) => new Date(issued.getTime() + days * 24 * 60 * 60 * 1000);
    const received = (days: number) =>
      membershipsService.listReceivedInvitations(t.db, invitee, after(days));
    expect((await received(6)).map((i) => i.id)).toEqual([inv.id]);
    expect(await received(8)).toEqual([]);
    await expectAppError(membershipsService.acceptInvitation(t.db, invitee, inv.id, after(8)), 404);
  });

  it('accepting an invitation as an existing member keeps their role', async () => {
    const owner = await insertUser(t.db);
    const wsId = await insertWorkspaceWith(t.db, owner);
    const member = await insertUser(t.db, 'Existing');
    await t.db.insert(workspaceMember).values({ workspaceId: wsId, userId: member, role: 'admin' });
    const inv = await membershipsRepo.insertInvitation(t.db, {
      workspaceId: wsId,
      email: 'existing@example.com',
      role: 'member',
      invitedById: owner,
      expiresAt: new Date(Date.now() + 60_000),
    });

    const result = await membershipsService.acceptInvitation(
      t.db,
      { id: member, email: 'Existing@Example.com' },
      inv.id,
    );
    expect(result).toEqual({ workspaceId: wsId, role: 'admin' });

    const [stored] = await t.db
      .select()
      .from(workspaceInvitation)
      .where(eq(workspaceInvitation.id, inv.id));
    expect(stored?.status).toBe('accepted');
    expect(stored?.acceptedAt).toBeInstanceOf(Date);
    const memberships = await t.db
      .select()
      .from(workspaceMember)
      .where(and(eq(workspaceMember.workspaceId, wsId), eq(workspaceMember.userId, member)));
    expect(memberships).toHaveLength(1);
    expect(memberships[0]?.role).toBe('admin');
  });
});

describe('repositories', () => {
  it('scope notification reads to their owner', async () => {
    const a = await insertUser(t.db);
    const b = await insertUser(t.db);
    const n = await notificationsRepo.insert(t.db, {
      userId: a,
      type: 'task_assigned',
      title: 'x',
    });
    expect(await notificationsRepo.markRead(t.db, b, n.id)).toBeUndefined();
    const read = await notificationsRepo.markRead(t.db, a, n.id);
    expect(read?.readAt).toBeInstanceOf(Date);
    // Marking again keeps the original timestamp.
    const again = await notificationsRepo.markRead(t.db, a, n.id);
    expect(again?.readAt?.getTime()).toBe(read?.readAt?.getTime());
  });

  it('users service returns 404 for unknown users', async () => {
    await expectAppError(usersService.getCurrentUser(t.db, crypto.randomUUID()), 404);
    await expectAppError(
      usersService.updateCurrentUser(t.db, crypto.randomUUID(), { name: 'x' }),
      404,
    );
  });
});
