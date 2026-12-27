import { describe, expect, it } from 'vitest';
import {
  canChangeMemberRole,
  canDeleteAuthoredItem,
  canGrantRole,
  canPerformWorkspaceAction,
  canRemoveMember,
  hasProjectAccess,
  type ProjectAccessInput,
  type WorkspaceAction,
} from '../../src/lib/permissions';

describe('workspace actions', () => {
  const matrix: [WorkspaceAction, owner: boolean, admin: boolean, member: boolean][] = [
    ['workspace:view', true, true, true],
    ['members:view', true, true, true],
    ['projects:create', true, true, true],
    ['workspace:update', true, true, false],
    ['members:add', true, true, false],
    ['invitations:manage', true, true, false],
    ['categories:manage', true, true, false],
    ['workspace:delete', true, false, false],
  ];
  it.each(matrix)('%s → owner:%s admin:%s member:%s', (action, owner, admin, member) => {
    expect(canPerformWorkspaceAction('owner', action)).toBe(owner);
    expect(canPerformWorkspaceAction('admin', action)).toBe(admin);
    expect(canPerformWorkspaceAction('member', action)).toBe(member);
  });
});

describe('canGrantRole', () => {
  it('lets owners grant anything, admins only member, members nothing', () => {
    expect(canGrantRole('owner', 'owner')).toBe(true);
    expect(canGrantRole('owner', 'admin')).toBe(true);
    expect(canGrantRole('admin', 'member')).toBe(true);
    expect(canGrantRole('admin', 'admin')).toBe(false);
    expect(canGrantRole('admin', 'owner')).toBe(false);
    expect(canGrantRole('member', 'member')).toBe(false);
  });
});

describe('canChangeMemberRole', () => {
  it('requires the actor to be an owner', () => {
    const d = canChangeMemberRole({
      actorRole: 'admin',
      targetRole: 'member',
      newRole: 'admin',
      ownerCount: 1,
    });
    expect(d).toEqual({
      allowed: false,
      reason: 'Only owners can change member roles',
      kind: 'forbidden',
    });
  });

  it('blocks demoting the last owner as a conflict', () => {
    const d = canChangeMemberRole({
      actorRole: 'owner',
      targetRole: 'owner',
      newRole: 'admin',
      ownerCount: 1,
    });
    expect(d).toMatchObject({ allowed: false, kind: 'conflict' });
  });

  it('allows demoting an owner when another owner remains', () => {
    expect(
      canChangeMemberRole({
        actorRole: 'owner',
        targetRole: 'owner',
        newRole: 'member',
        ownerCount: 2,
      }),
    ).toEqual({ allowed: true });
  });

  it('allows owner → owner no-op even with one owner', () => {
    expect(
      canChangeMemberRole({
        actorRole: 'owner',
        targetRole: 'owner',
        newRole: 'owner',
        ownerCount: 1,
      }),
    ).toEqual({ allowed: true });
  });
});

describe('canRemoveMember', () => {
  const base = { ownerCount: 2, isSelf: false };
  it('owners remove anyone', () => {
    expect(canRemoveMember({ ...base, actorRole: 'owner', targetRole: 'admin' }).allowed).toBe(
      true,
    );
    expect(canRemoveMember({ ...base, actorRole: 'owner', targetRole: 'owner' }).allowed).toBe(
      true,
    );
  });
  it('admins remove members only', () => {
    expect(canRemoveMember({ ...base, actorRole: 'admin', targetRole: 'member' }).allowed).toBe(
      true,
    );
    expect(canRemoveMember({ ...base, actorRole: 'admin', targetRole: 'admin' })).toMatchObject({
      allowed: false,
      kind: 'forbidden',
    });
  });
  it('members cannot remove others but can leave', () => {
    expect(canRemoveMember({ ...base, actorRole: 'member', targetRole: 'member' }).allowed).toBe(
      false,
    );
    expect(
      canRemoveMember({ ...base, isSelf: true, actorRole: 'member', targetRole: 'member' }).allowed,
    ).toBe(true);
  });
  it('never removes the last owner, even themselves', () => {
    expect(
      canRemoveMember({ ownerCount: 1, isSelf: true, actorRole: 'owner', targetRole: 'owner' }),
    ).toMatchObject({ allowed: false, kind: 'conflict' });
  });
});

describe('project access', () => {
  const access = (over: Partial<ProjectAccessInput>): ProjectAccessInput => ({
    workspaceRole: 'member',
    projectRole: null,
    visibility: 'workspace',
    ...over,
  });

  it('workspace-visible projects are viewable by every workspace member', () => {
    expect(hasProjectAccess(access({}), 'view')).toBe(true);
    expect(hasProjectAccess(access({}), 'contribute')).toBe(false);
    expect(hasProjectAccess(access({}), 'manage')).toBe(false);
  });

  it('public projects give the team the same access as workspace-visible ones', () => {
    expect(hasProjectAccess(access({ visibility: 'public' }), 'view')).toBe(true);
    expect(hasProjectAccess(access({ visibility: 'public' }), 'contribute')).toBe(false);
  });

  it('only workspace owners and admins may publish', () => {
    expect(canPerformWorkspaceAction('member', 'projects:publish')).toBe(false);
    expect(canPerformWorkspaceAction('admin', 'projects:publish')).toBe(true);
  });

  it('private projects require project membership or workspace admin', () => {
    expect(hasProjectAccess(access({ visibility: 'private' }), 'view')).toBe(false);
    expect(hasProjectAccess(access({ visibility: 'private', projectRole: 'member' }), 'view')).toBe(
      true,
    );
    expect(
      hasProjectAccess(access({ visibility: 'private', workspaceRole: 'admin' }), 'view'),
    ).toBe(true);
  });

  it('project members contribute; managers and workspace admins manage', () => {
    expect(hasProjectAccess(access({ projectRole: 'member' }), 'contribute')).toBe(true);
    expect(hasProjectAccess(access({ projectRole: 'member' }), 'manage')).toBe(false);
    expect(hasProjectAccess(access({ projectRole: 'manager' }), 'manage')).toBe(true);
    expect(hasProjectAccess(access({ workspaceRole: 'owner' }), 'manage')).toBe(true);
  });

  it('authors delete their own items only while they can contribute', () => {
    const u = 'u1';
    expect(canDeleteAuthoredItem(access({ projectRole: 'member' }), u, u)).toBe(true);
    expect(canDeleteAuthoredItem(access({ projectRole: 'member' }), 'other', u)).toBe(false);
    expect(canDeleteAuthoredItem(access({}), u, u)).toBe(false);
    expect(canDeleteAuthoredItem(access({ projectRole: 'manager' }), 'other', u)).toBe(true);
    expect(canDeleteAuthoredItem(access({ projectRole: 'manager' }), null, u)).toBe(true);
  });
});
