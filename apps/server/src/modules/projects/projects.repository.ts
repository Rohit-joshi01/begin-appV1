import { project, projectCategory, projectMember, user, type Executor } from '@begin/db';
import type {
  ListProjectsQuery,
  ProjectRole,
  ProjectStatus,
  ProjectVisibility,
} from '@begin/validators';
import { and, asc, count, desc, eq, ne, or, type SQL } from 'drizzle-orm';
import { pageOffset } from '../../lib/pagination';
import { containsText } from '../../lib/sql';
import type { CategoryRow, ProjectMemberView, ProjectRow } from './projects.types';

export interface ProjectInsert {
  workspaceId: string;
  name: string;
  description: string | null;
  status?: ProjectStatus | undefined;
  visibility?: ProjectVisibility | undefined;
  categoryId: string | null;
  createdById: string;
}

export async function insertWithManager(db: Executor, values: ProjectInsert): Promise<ProjectRow> {
  const [row] = await db.insert(project).values(values).returning();
  if (!row) throw new Error('Project insert returned no row');
  await db
    .insert(projectMember)
    .values({ projectId: row.id, userId: values.createdById, role: 'manager' });
  return row;
}

const SORT_COLUMNS = {
  name: project.name,
  createdAt: project.createdAt,
  updatedAt: project.updatedAt,
} as const;

/**
 * Lists projects in a workspace the caller can see. `visibleTo` restricts private projects
 * to those the user is a member of; pass `null` for workspace owners/admins (see everything).
 */
export async function listInWorkspace(
  db: Executor,
  workspaceId: string,
  query: ListProjectsQuery,
  visibleTo: string | null,
): Promise<{ items: ProjectRow[]; total: number }> {
  const filters: (SQL | undefined)[] = [
    eq(project.workspaceId, workspaceId),
    query.status ? eq(project.status, query.status) : undefined,
    query.categoryId ? eq(project.categoryId, query.categoryId) : undefined,
    query.q ? searchFilter(query.q) : undefined,
  ];
  if (visibleTo) {
    filters.push(or(ne(project.visibility, 'private'), eq(projectMember.userId, visibleTo)));
  }
  const where = and(...filters);
  const membershipJoin = and(
    eq(projectMember.projectId, project.id),
    visibleTo ? eq(projectMember.userId, visibleTo) : undefined,
  );
  const order = query.order === 'asc' ? asc : desc;

  const base = db.select({ project }).from(project);
  const listQuery = (visibleTo ? base.leftJoin(projectMember, membershipJoin) : base)
    .where(where)
    .orderBy(order(SORT_COLUMNS[query.sort]), order(project.id))
    .limit(query.pageSize)
    .offset(pageOffset(query.page, query.pageSize));

  const countBase = db.select({ total: count() }).from(project);
  const countQuery = (
    visibleTo ? countBase.leftJoin(projectMember, membershipJoin) : countBase
  ).where(where);

  const [rows, [totalRow]] = await Promise.all([listQuery, countQuery]);
  return { items: rows.map((r) => r.project), total: totalRow?.total ?? 0 };
}

function searchFilter(q: string): SQL | undefined {
  return or(containsText(project.name, q), containsText(project.description, q));
}

export async function update(
  db: Executor,
  id: string,
  values: Partial<Omit<ProjectInsert, 'workspaceId' | 'createdById'>>,
): Promise<ProjectRow | undefined> {
  const [row] = await db.update(project).set(values).where(eq(project.id, id)).returning();
  return row;
}

export async function remove(db: Executor, id: string): Promise<void> {
  await db.delete(project).where(eq(project.id, id));
}

const memberColumns = {
  userId: projectMember.userId,
  name: user.name,
  image: user.image,
  role: projectMember.role,
  addedAt: projectMember.addedAt,
};

export function listMembers(db: Executor, projectId: string): Promise<ProjectMemberView[]> {
  return db
    .select(memberColumns)
    .from(projectMember)
    .innerJoin(user, eq(user.id, projectMember.userId))
    .where(eq(projectMember.projectId, projectId))
    .orderBy(asc(projectMember.addedAt));
}

export async function findMember(
  db: Executor,
  projectId: string,
  userId: string,
): Promise<ProjectMemberView | undefined> {
  const [row] = await db
    .select(memberColumns)
    .from(projectMember)
    .innerJoin(user, eq(user.id, projectMember.userId))
    .where(and(eq(projectMember.projectId, projectId), eq(projectMember.userId, userId)))
    .limit(1);
  return row;
}

export async function insertMember(
  db: Executor,
  projectId: string,
  userId: string,
  role: ProjectRole,
): Promise<void> {
  await db.insert(projectMember).values({ projectId, userId, role });
}

export async function updateMemberRole(
  db: Executor,
  projectId: string,
  userId: string,
  role: ProjectRole,
): Promise<boolean> {
  const rows = await db
    .update(projectMember)
    .set({ role })
    .where(and(eq(projectMember.projectId, projectId), eq(projectMember.userId, userId)))
    .returning({ id: projectMember.id });
  return rows.length > 0;
}

export async function removeMember(
  db: Executor,
  projectId: string,
  userId: string,
): Promise<boolean> {
  const rows = await db
    .delete(projectMember)
    .where(and(eq(projectMember.projectId, projectId), eq(projectMember.userId, userId)))
    .returning({ id: projectMember.id });
  return rows.length > 0;
}

export async function countManagers(db: Executor, projectId: string): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(projectMember)
    .where(and(eq(projectMember.projectId, projectId), eq(projectMember.role, 'manager')));
  return row?.n ?? 0;
}

export function listCategories(db: Executor, workspaceId: string): Promise<CategoryRow[]> {
  return db
    .select()
    .from(projectCategory)
    .where(eq(projectCategory.workspaceId, workspaceId))
    .orderBy(asc(projectCategory.name));
}

export async function findCategory(
  db: Executor,
  workspaceId: string,
  categoryId: string,
): Promise<CategoryRow | undefined> {
  const [row] = await db
    .select()
    .from(projectCategory)
    .where(and(eq(projectCategory.id, categoryId), eq(projectCategory.workspaceId, workspaceId)))
    .limit(1);
  return row;
}

export async function insertCategory(
  db: Executor,
  values: { workspaceId: string; name: string; color: string | null },
): Promise<CategoryRow> {
  const [row] = await db.insert(projectCategory).values(values).returning();
  if (!row) throw new Error('Category insert returned no row');
  return row;
}

export async function removeCategory(
  db: Executor,
  workspaceId: string,
  categoryId: string,
): Promise<boolean> {
  const rows = await db
    .delete(projectCategory)
    .where(and(eq(projectCategory.id, categoryId), eq(projectCategory.workspaceId, workspaceId)))
    .returning({ id: projectCategory.id });
  return rows.length > 0;
}
