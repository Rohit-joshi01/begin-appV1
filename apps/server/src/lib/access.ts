/**
 * Database-backed authorization. Every check resolves the caller's role from the database.
 *
 * Callers who cannot see a resource get 404 (so ids cannot be probed across workspaces);
 * callers who can see it but lack the required permission get 403.
 */
import { milestone, project, projectMember, task, workspaceMember, type Database } from '@begin/db';
import type { WorkspaceRole } from '@begin/validators/enums';
import { and, eq } from 'drizzle-orm';
import { forbidden, notFound } from './errors';
import {
  canPerformWorkspaceAction,
  hasProjectAccess,
  type ProjectAccessInput,
  type ProjectAccessLevel,
  type WorkspaceAction,
} from './permissions';

export async function getWorkspaceRole(
  db: Database,
  workspaceId: string,
  userId: string,
): Promise<WorkspaceRole | null> {
  const [row] = await db
    .select({ role: workspaceMember.role })
    .from(workspaceMember)
    .where(and(eq(workspaceMember.workspaceId, workspaceId), eq(workspaceMember.userId, userId)))
    .limit(1);
  return row?.role ?? null;
}

/** Returns the caller's role, 404 for non-members, 403 when the role lacks `action`. */
export async function requireWorkspaceAccess(
  db: Database,
  workspaceId: string,
  userId: string,
  action: WorkspaceAction = 'workspace:view',
): Promise<WorkspaceRole> {
  const role = await getWorkspaceRole(db, workspaceId, userId);
  if (!role) throw notFound('Workspace');
  if (!canPerformWorkspaceAction(role, action)) throw forbidden();
  return role;
}

export type ProjectRow = typeof project.$inferSelect;

export interface ProjectAccess {
  project: ProjectRow;
  access: ProjectAccessInput;
}

export async function requireProjectAccess(
  db: Database,
  projectId: string,
  userId: string,
  level: ProjectAccessLevel,
  /** Name used in the 404 message, so child resources do not reveal the parent project. */
  resource = 'Project',
): Promise<ProjectAccess> {
  const [row] = await db
    .select({
      project,
      workspaceRole: workspaceMember.role,
      projectRole: projectMember.role,
    })
    .from(project)
    .leftJoin(
      workspaceMember,
      and(eq(workspaceMember.workspaceId, project.workspaceId), eq(workspaceMember.userId, userId)),
    )
    .leftJoin(
      projectMember,
      and(eq(projectMember.projectId, project.id), eq(projectMember.userId, userId)),
    )
    .where(eq(project.id, projectId))
    .limit(1);

  if (!row?.workspaceRole) throw notFound(resource);
  const access: ProjectAccessInput = {
    workspaceRole: row.workspaceRole,
    projectRole: row.projectRole,
    visibility: row.project.visibility,
  };
  if (!hasProjectAccess(access, 'view')) throw notFound(resource);
  if (!hasProjectAccess(access, level)) throw forbidden();
  return { project: row.project, access };
}

export type TaskRow = typeof task.$inferSelect;

export async function requireTaskAccess(
  db: Database,
  taskId: string,
  userId: string,
  level: ProjectAccessLevel,
): Promise<ProjectAccess & { task: TaskRow }> {
  const [row] = await db.select().from(task).where(eq(task.id, taskId)).limit(1);
  if (!row) throw notFound('Task');
  return { task: row, ...(await requireProjectAccess(db, row.projectId, userId, level, 'Task')) };
}

export type MilestoneRow = typeof milestone.$inferSelect;

export async function requireMilestoneAccess(
  db: Database,
  milestoneId: string,
  userId: string,
  level: ProjectAccessLevel,
): Promise<ProjectAccess & { milestone: MilestoneRow }> {
  const [row] = await db.select().from(milestone).where(eq(milestone.id, milestoneId)).limit(1);
  if (!row) throw notFound('Milestone');
  const projectAccess = await requireProjectAccess(db, row.projectId, userId, level, 'Milestone');
  return { milestone: row, ...projectAccess };
}
