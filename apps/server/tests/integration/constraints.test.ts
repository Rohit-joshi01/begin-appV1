import {
  milestone,
  milestoneTask,
  project,
  projectMember,
  socialLink,
  task,
  taskAssignee,
  user,
  userProfile,
  workspace,
  workspaceInvitation,
  workspaceMember,
} from '@begin/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getConstraintViolation } from '../../src/lib/errors';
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

const violation = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (error) {
    return getConstraintViolation(error);
  }
  return 'none';
};

describe('foreign keys', () => {
  it('reject a membership for a missing workspace or user', async () => {
    const userId = await insertUser(t.db);
    expect(
      await violation(
        t.db.insert(workspaceMember).values({ workspaceId: crypto.randomUUID(), userId }),
      ),
    ).toBe('foreign_key');
    const wsId = await insertWorkspaceWith(t.db, userId);
    expect(
      await violation(
        t.db.insert(workspaceMember).values({ workspaceId: wsId, userId: crypto.randomUUID() }),
      ),
    ).toBe('foreign_key');
  });

  it('reject a task in a missing project', async () => {
    expect(
      await violation(t.db.insert(task).values({ projectId: crypto.randomUUID(), title: 'x' })),
    ).toBe('foreign_key');
  });

  it('cascade a workspace delete to projects, tasks, milestones and memberships', async () => {
    const owner = await insertUser(t.db);
    const wsId = await insertWorkspaceWith(t.db, owner);
    const pid = await insertProjectWith(t.db, wsId, owner);
    const tid = await insertTaskWith(t.db, pid, owner);
    const [m] = await t.db.insert(milestone).values({ projectId: pid, title: 'M' }).returning();
    await t.db.insert(milestoneTask).values({ milestoneId: m!.id, taskId: tid });

    await t.db.delete(workspace).where(eq(workspace.id, wsId));

    expect(await t.db.select().from(project).where(eq(project.id, pid))).toHaveLength(0);
    expect(await t.db.select().from(task).where(eq(task.id, tid))).toHaveLength(0);
    expect(await t.db.select().from(milestone).where(eq(milestone.id, m!.id))).toHaveLength(0);
    expect(
      await t.db.select().from(milestoneTask).where(eq(milestoneTask.taskId, tid)),
    ).toHaveLength(0);
    expect(
      await t.db.select().from(workspaceMember).where(eq(workspaceMember.workspaceId, wsId)),
    ).toHaveLength(0);
    // The user is unaffected.
    expect(await t.db.select().from(user).where(eq(user.id, owner))).toHaveLength(1);
  });

  it('set creator references to null when a user is deleted, but remove their memberships', async () => {
    const owner = await insertUser(t.db);
    const creator = await insertUser(t.db);
    const wsId = await insertWorkspaceWith(t.db, owner);
    await t.db.insert(workspaceMember).values({ workspaceId: wsId, userId: creator });
    const pid = await insertProjectWith(t.db, wsId, owner);
    const [created] = await t.db
      .insert(task)
      .values({ projectId: pid, title: 'by creator', createdById: creator })
      .returning();
    await t.db.insert(taskAssignee).values({ taskId: created!.id, userId: creator });

    await t.db.delete(user).where(eq(user.id, creator));

    const [after] = await t.db.select().from(task).where(eq(task.id, created!.id));
    expect(after?.createdById).toBeNull();
    expect(
      await t.db.select().from(taskAssignee).where(eq(taskAssignee.userId, creator)),
    ).toHaveLength(0);
    expect(
      await t.db.select().from(workspaceMember).where(eq(workspaceMember.userId, creator)),
    ).toHaveLength(0);
  });
});

describe('unique constraints', () => {
  it('enforce one membership per user and workspace', async () => {
    const u = await insertUser(t.db);
    const wsId = await insertWorkspaceWith(t.db, u);
    expect(
      await violation(t.db.insert(workspaceMember).values({ workspaceId: wsId, userId: u })),
    ).toBe('unique');
  });

  it('enforce unique workspace slugs, usernames and emails', async () => {
    const u = await insertUser(t.db);
    await insertWorkspaceWith(t.db, u, 'unique-slug');
    expect(await violation(t.db.insert(workspace).values({ name: 'x', slug: 'unique-slug' }))).toBe(
      'unique',
    );

    await t.db.insert(userProfile).values({ userId: u, username: 'taken' });
    const other = await insertUser(t.db);
    expect(
      await violation(t.db.insert(userProfile).values({ userId: other, username: 'taken' })),
    ).toBe('unique');

    const [row] = await t.db.select().from(user).where(eq(user.id, u));
    expect(
      await violation(
        t.db.insert(user).values({ id: crypto.randomUUID(), name: 'dup', email: row!.email }),
      ),
    ).toBe('unique');
  });

  it('enforce one social link per platform and one milestone per task', async () => {
    const u = await insertUser(t.db);
    await t.db.insert(socialLink).values({ userId: u, platform: 'github', url: 'https://a' });
    expect(
      await violation(
        t.db.insert(socialLink).values({ userId: u, platform: 'github', url: 'https://b' }),
      ),
    ).toBe('unique');

    const wsId = await insertWorkspaceWith(t.db, u);
    const pid = await insertProjectWith(t.db, wsId, u);
    const tid = await insertTaskWith(t.db, pid);
    const [m1] = await t.db.insert(milestone).values({ projectId: pid, title: '1' }).returning();
    const [m2] = await t.db.insert(milestone).values({ projectId: pid, title: '2' }).returning();
    await t.db.insert(milestoneTask).values({ milestoneId: m1!.id, taskId: tid });
    expect(
      await violation(t.db.insert(milestoneTask).values({ milestoneId: m2!.id, taskId: tid })),
    ).toBe('unique');
  });

  it('allow only one pending invitation per email, but any number of past ones', async () => {
    const u = await insertUser(t.db);
    const wsId = await insertWorkspaceWith(t.db, u);
    const base = {
      workspaceId: wsId,
      email: 'pending@example.com',
      expiresAt: new Date(Date.now() + 60_000),
    };
    await t.db.insert(workspaceInvitation).values({ ...base, tokenHash: 'h1', status: 'revoked' });
    await t.db.insert(workspaceInvitation).values({ ...base, tokenHash: 'h2', status: 'accepted' });
    await t.db.insert(workspaceInvitation).values({ ...base, tokenHash: 'h3' });
    expect(
      await violation(t.db.insert(workspaceInvitation).values({ ...base, tokenHash: 'h4' })),
    ).toBe('unique');
  });

  it('enforce one project member row per user', async () => {
    const u = await insertUser(t.db);
    const wsId = await insertWorkspaceWith(t.db, u);
    const pid = await insertProjectWith(t.db, wsId, u);
    expect(await violation(t.db.insert(projectMember).values({ projectId: pid, userId: u }))).toBe(
      'unique',
    );
  });
});
