import type { Database } from '@begin/db';
import type {
  AddProjectMemberInput,
  CreateProjectCategoryInput,
  CreateProjectInput,
  ListProjectsQuery,
  ProjectRole,
  UpdateProjectInput,
  WorkspaceRole,
} from '@begin/validators';
import { getWorkspaceRole, requireProjectAccess, requireWorkspaceAccess } from '../../lib/access';
import {
  conflict,
  forbidden,
  notFound,
  validationError,
  withUniqueConflict,
} from '../../lib/errors';
import { buildPageMeta, type Page } from '../../lib/pagination';
import { canPerformWorkspaceAction, hasMinRole } from '../../lib/permissions';
import { notify } from '../notifications/notifications.service';
import * as repo from './projects.repository';
import type { CategoryRow, ProjectMemberView, ProjectRow } from './projects.types';

const NAME_TAKEN = 'A project with this name already exists in the workspace';

/** A category id from the client must belong to the same workspace. */
async function assertCategoryInWorkspace(
  db: Database,
  workspaceId: string,
  categoryId: string | null | undefined,
): Promise<void> {
  if (!categoryId) return;
  if (!(await repo.findCategory(db, workspaceId, categoryId))) {
    throw validationError('Category does not belong to this workspace', [
      { path: 'categoryId', message: 'Unknown category' },
    ]);
  }
}

/** Making a project public shows it to everyone on Begin, so a project manager is not enough. */
function assertCanPublish(role: WorkspaceRole): void {
  if (!canPerformWorkspaceAction(role, 'projects:publish')) {
    throw forbidden('Only workspace owners and admins can make a project public');
  }
}

export async function createProject(
  db: Database,
  userId: string,
  workspaceId: string,
  input: CreateProjectInput,
): Promise<ProjectRow> {
  const role = await requireWorkspaceAccess(db, workspaceId, userId, 'projects:create');
  if (input.visibility === 'public') assertCanPublish(role);
  await assertCategoryInWorkspace(db, workspaceId, input.categoryId);
  return withUniqueConflict(NAME_TAKEN, () =>
    db.transaction((tx) =>
      repo.insertWithManager(tx, {
        workspaceId,
        name: input.name,
        description: input.description ?? null,
        status: input.status,
        visibility: input.visibility,
        categoryId: input.categoryId ?? null,
        createdById: userId,
      }),
    ),
  );
}

export async function listProjects(
  db: Database,
  userId: string,
  workspaceId: string,
  query: ListProjectsQuery,
): Promise<Page<ProjectRow>> {
  const role = await requireWorkspaceAccess(db, workspaceId, userId, 'workspace:view');
  const visibleTo = hasMinRole(role, 'admin') ? null : userId;
  const { items, total } = await repo.listInWorkspace(db, workspaceId, query, visibleTo);
  return { items, meta: buildPageMeta(query.page, query.pageSize, total) };
}

export async function getProject(db: Database, userId: string, projectId: string) {
  return (await requireProjectAccess(db, projectId, userId, 'view')).project;
}

export async function updateProject(
  db: Database,
  userId: string,
  projectId: string,
  input: UpdateProjectInput,
): Promise<ProjectRow> {
  const { project, access } = await requireProjectAccess(db, projectId, userId, 'manage');
  if (input.visibility === 'public' && project.visibility !== 'public') {
    assertCanPublish(access.workspaceRole);
  }
  await assertCategoryInWorkspace(db, project.workspaceId, input.categoryId);
  const row = await withUniqueConflict(NAME_TAKEN, () => repo.update(db, projectId, input));
  if (!row) throw notFound('Project');
  return row;
}

export async function deleteProject(db: Database, userId: string, projectId: string) {
  await requireProjectAccess(db, projectId, userId, 'manage');
  await repo.remove(db, projectId);
}

export async function listProjectMembers(
  db: Database,
  userId: string,
  projectId: string,
): Promise<ProjectMemberView[]> {
  await requireProjectAccess(db, projectId, userId, 'view');
  return repo.listMembers(db, projectId);
}

/** Project members must already belong to the project's workspace. */
export async function addProjectMember(
  db: Database,
  actorId: string,
  projectId: string,
  input: AddProjectMemberInput,
): Promise<ProjectMemberView> {
  const { project } = await requireProjectAccess(db, projectId, actorId, 'manage');
  if (!(await getWorkspaceRole(db, project.workspaceId, input.userId))) {
    throw notFound('Workspace member');
  }
  await withUniqueConflict('User is already a member of this project', () =>
    repo.insertMember(db, projectId, input.userId, input.role),
  );
  await notify(db, {
    userId: input.userId,
    type: 'project_member_added',
    title: `You were added to ${project.name}`,
    data: { projectId, workspaceId: project.workspaceId },
  });
  const member = await repo.findMember(db, projectId, input.userId);
  if (!member) throw notFound('Project member');
  return member;
}

export async function updateProjectMember(
  db: Database,
  actorId: string,
  projectId: string,
  targetUserId: string,
  role: ProjectRole,
): Promise<ProjectMemberView> {
  await requireProjectAccess(db, projectId, actorId, 'manage');
  const target = await repo.findMember(db, projectId, targetUserId);
  if (!target) throw notFound('Project member');
  await repo.updateMemberRole(db, projectId, targetUserId, role);
  return { ...target, role };
}

export async function removeProjectMember(
  db: Database,
  actorId: string,
  projectId: string,
  targetUserId: string,
): Promise<void> {
  await requireProjectAccess(db, projectId, actorId, 'manage');
  const target = await repo.findMember(db, projectId, targetUserId);
  if (!target) throw notFound('Project member');
  if (target.role === 'manager' && (await repo.countManagers(db, projectId)) <= 1) {
    // Workspace owners/admins can still manage the project, but keep a named manager.
    throw conflict('A project must have at least one manager');
  }
  await repo.removeMember(db, projectId, targetUserId);
}

export async function listCategories(
  db: Database,
  userId: string,
  workspaceId: string,
): Promise<CategoryRow[]> {
  await requireWorkspaceAccess(db, workspaceId, userId, 'workspace:view');
  return repo.listCategories(db, workspaceId);
}

export async function createCategory(
  db: Database,
  userId: string,
  workspaceId: string,
  input: CreateProjectCategoryInput,
): Promise<CategoryRow> {
  await requireWorkspaceAccess(db, workspaceId, userId, 'categories:manage');
  return withUniqueConflict('A category with this name already exists', () =>
    repo.insertCategory(db, { workspaceId, name: input.name, color: input.color ?? null }),
  );
}

export async function deleteCategory(
  db: Database,
  userId: string,
  workspaceId: string,
  categoryId: string,
): Promise<void> {
  await requireWorkspaceAccess(db, workspaceId, userId, 'categories:manage');
  if (!(await repo.removeCategory(db, workspaceId, categoryId))) throw notFound('Category');
}
