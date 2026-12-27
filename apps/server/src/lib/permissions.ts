/**
 * Pure permission rules. Inputs come from database-backed lookups (see access.ts), never
 * from client-supplied role values.
 */
import type { ProjectRole, ProjectVisibility, WorkspaceRole } from '@begin/validators/enums';

const ROLE_RANK: Record<WorkspaceRole, number> = { owner: 3, admin: 2, member: 1 };

export type WorkspaceAction =
  | 'workspace:view'
  | 'workspace:update'
  | 'workspace:delete'
  | 'members:view'
  | 'members:add'
  | 'invitations:manage'
  | 'categories:manage'
  | 'projects:create'
  | 'projects:publish';

const WORKSPACE_ACTION_MIN_ROLE: Record<WorkspaceAction, WorkspaceRole> = {
  'workspace:view': 'member',
  'members:view': 'member',
  'projects:create': 'member',
  'workspace:update': 'admin',
  'members:add': 'admin',
  'invitations:manage': 'admin',
  'categories:manage': 'admin',
  'projects:publish': 'admin',
  'workspace:delete': 'owner',
};

export function hasMinRole(role: WorkspaceRole, minimum: WorkspaceRole): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[minimum];
}

export function canPerformWorkspaceAction(role: WorkspaceRole, action: WorkspaceAction): boolean {
  return hasMinRole(role, WORKSPACE_ACTION_MIN_ROLE[action]);
}

/** Owners may grant any role; admins may only grant `member`. */
export function canGrantRole(actorRole: WorkspaceRole, grantedRole: WorkspaceRole): boolean {
  if (actorRole === 'owner') return true;
  if (actorRole === 'admin') return grantedRole === 'member';
  return false;
}

/** `forbidden` maps to 403; `conflict` (a business invariant would break) maps to 409. */
export type Decision =
  { allowed: true } | { allowed: false; reason: string; kind: 'forbidden' | 'conflict' };
const allow: Decision = { allowed: true };
const deny = (reason: string, kind: 'forbidden' | 'conflict' = 'forbidden'): Decision => ({
  allowed: false,
  reason,
  kind,
});
const LAST_OWNER = 'A workspace must have at least one owner';

export interface RoleChangeInput {
  actorRole: WorkspaceRole;
  targetRole: WorkspaceRole;
  newRole: WorkspaceRole;
  ownerCount: number;
}

/** Only owners change roles, and a workspace must always keep at least one owner. */
export function canChangeMemberRole(input: RoleChangeInput): Decision {
  if (input.actorRole !== 'owner') return deny('Only owners can change member roles');
  if (input.targetRole === 'owner' && input.newRole !== 'owner' && input.ownerCount <= 1) {
    return deny(LAST_OWNER, 'conflict');
  }
  return allow;
}

export interface RemoveMemberInput {
  actorRole: WorkspaceRole;
  targetRole: WorkspaceRole;
  isSelf: boolean;
  ownerCount: number;
}

/**
 * Anyone may leave; owners remove anyone; admins remove plain members only.
 * The last owner can never be removed.
 */
export function canRemoveMember(input: RemoveMemberInput): Decision {
  if (input.targetRole === 'owner' && input.ownerCount <= 1) {
    return deny(LAST_OWNER, 'conflict');
  }
  if (input.isSelf) return allow;
  if (input.actorRole === 'owner') return allow;
  if (input.actorRole === 'admin' && input.targetRole === 'member') return allow;
  return deny('You cannot remove this member');
}

export interface ProjectAccessInput {
  workspaceRole: WorkspaceRole;
  projectRole: ProjectRole | null;
  visibility: ProjectVisibility;
}

export type ProjectAccessLevel = 'view' | 'contribute' | 'manage';

const isWorkspaceAdmin = (role: WorkspaceRole) => hasMinRole(role, 'admin');

export function canViewProject(a: ProjectAccessInput): boolean {
  return isWorkspaceAdmin(a.workspaceRole) || a.visibility !== 'private' || a.projectRole !== null;
}

/** Create and edit tasks, milestones and comments. */
export function canContributeToProject(a: ProjectAccessInput): boolean {
  return isWorkspaceAdmin(a.workspaceRole) || a.projectRole !== null;
}

/** Edit project settings, delete the project, manage project members. */
export function canManageProject(a: ProjectAccessInput): boolean {
  return isWorkspaceAdmin(a.workspaceRole) || a.projectRole === 'manager';
}

export function hasProjectAccess(a: ProjectAccessInput, level: ProjectAccessLevel): boolean {
  switch (level) {
    case 'view':
      return canViewProject(a);
    case 'contribute':
      return canContributeToProject(a);
    case 'manage':
      return canManageProject(a);
  }
}

/** Authors may delete their own tasks/comments; project managers may delete any. */
export function canDeleteAuthoredItem(
  a: ProjectAccessInput,
  authorId: string | null,
  userId: string,
): boolean {
  return canManageProject(a) || (authorId === userId && canContributeToProject(a));
}
