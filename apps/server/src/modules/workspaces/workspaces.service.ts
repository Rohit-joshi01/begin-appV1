import type { Database } from '@begin/db';
import type {
  CreateWorkspaceInput,
  PaginationQuery,
  UpdateWorkspaceInput,
} from '@begin/validators';
import { requireWorkspaceAccess } from '../../lib/access';
import { duplicateSince } from '../../lib/duplicates';
import { conflict, getConstraintViolation, notFound, withUniqueConflict } from '../../lib/errors';
import { buildPageMeta, type Page } from '../../lib/pagination';
import { randomSuffix, slugify } from '../../lib/slug';
import * as repo from './workspaces.repository';
import type { WorkspaceWithRole } from './workspaces.types';

const SLUG_TAKEN = 'A workspace with this slug already exists';
const JUST_CREATED = 'You already started a venture with this name a moment ago.';

/**
 * Creates the workspace and makes the creator its owner, atomically. The same request sent
 * twice creates one: write transactions run one after the other, so the second sees the first.
 */
export async function createWorkspace(
  db: Database,
  userId: string,
  input: CreateWorkspaceInput,
): Promise<WorkspaceWithRole> {
  const base = {
    name: input.name,
    slug: input.slug ?? slugify(input.name),
    description: input.description ?? null,
  };
  const insert = (data: typeof base) =>
    db.transaction(async (tx) => {
      if (await repo.createdSince(tx, userId, data.name, duplicateSince())) {
        throw conflict(JUST_CREATED);
      }
      return repo.insertWithOwner(tx, data, userId);
    });
  try {
    const row = await insert(base);
    return { ...row, role: 'owner' };
  } catch (error) {
    if (getConstraintViolation(error) !== 'unique') throw error;
    // An explicit slug is the caller's choice; a derived one is made unique automatically.
    if (input.slug) throw conflict(SLUG_TAKEN);
    const retry = { ...base, slug: `${base.slug.slice(0, 41)}-${randomSuffix()}` };
    const row = await withUniqueConflict(SLUG_TAKEN, () => insert(retry));
    return { ...row, role: 'owner' };
  }
}

export async function listMyWorkspaces(
  db: Database,
  userId: string,
  query: PaginationQuery,
): Promise<Page<WorkspaceWithRole>> {
  const { items, total } = await repo.listForUser(db, userId, query.page, query.pageSize);
  return { items, meta: buildPageMeta(query.page, query.pageSize, total) };
}

export async function getWorkspace(
  db: Database,
  userId: string,
  workspaceId: string,
): Promise<WorkspaceWithRole> {
  const role = await requireWorkspaceAccess(db, workspaceId, userId, 'workspace:view');
  const row = await repo.findById(db, workspaceId);
  if (!row) throw notFound('Workspace');
  return { ...row, role };
}

export async function updateWorkspace(
  db: Database,
  userId: string,
  workspaceId: string,
  input: UpdateWorkspaceInput,
): Promise<WorkspaceWithRole> {
  const role = await requireWorkspaceAccess(db, workspaceId, userId, 'workspace:update');
  const row = await withUniqueConflict(SLUG_TAKEN, () => repo.update(db, workspaceId, input));
  if (!row) throw notFound('Workspace');
  return { ...row, role };
}

/** Deletes the workspace; projects, tasks, milestones and memberships cascade. */
export async function deleteWorkspace(
  db: Database,
  userId: string,
  workspaceId: string,
): Promise<void> {
  await requireWorkspaceAccess(db, workspaceId, userId, 'workspace:delete');
  await repo.remove(db, workspaceId);
}
