import {
  projectMember,
  task,
  taskActivity,
  taskAssignee,
  taskComment,
  user,
  workspaceMember,
  type Executor,
} from '@begin/db';
import type { ListTasksQuery, TaskActivityType, TaskPriority, TaskStatus } from '@begin/validators';
import { and, asc, count, desc, eq, exists, gt, inArray, isNull, sql, type SQL } from 'drizzle-orm';
import { pageOffset } from '../../lib/pagination';
import { containsText, insertionOrder } from '../../lib/sql';
import type { TaskActivityRow, TaskAssigneeView, TaskCommentView, TaskRow } from './tasks.types';

export interface TaskInsert {
  projectId: string;
  title: string;
  description: string | null;
  status?: TaskStatus | undefined;
  priority?: TaskPriority | undefined;
  dueDate: Date | null;
  completedAt: Date | null;
  createdById: string;
}

export async function insert(db: Executor, values: TaskInsert): Promise<TaskRow> {
  const [row] = await db.insert(task).values(values).returning();
  if (!row) throw new Error('Task insert returned no row');
  return row;
}

/** Whether this person already created the same task in the project after `since`. */
export async function createdSince(
  db: Executor,
  values: Pick<TaskInsert, 'projectId' | 'title' | 'description' | 'createdById'>,
  since: Date,
): Promise<boolean> {
  const [row] = await db
    .select({ id: task.id })
    .from(task)
    .where(
      and(
        eq(task.projectId, values.projectId),
        eq(task.createdById, values.createdById),
        eq(task.title, values.title),
        values.description === null
          ? isNull(task.description)
          : eq(task.description, values.description),
        gt(task.createdAt, since),
      ),
    )
    .limit(1);
  return row !== undefined;
}

const PRIORITY_RANK = sql`case ${task.priority} when 'urgent' then 4 when 'high' then 3 when 'medium' then 2 else 1 end`;

export async function listInProject(
  db: Executor,
  projectId: string,
  query: ListTasksQuery,
): Promise<{ items: TaskRow[]; total: number }> {
  const filters: (SQL | undefined)[] = [
    eq(task.projectId, projectId),
    query.status ? eq(task.status, query.status) : undefined,
    query.priority ? eq(task.priority, query.priority) : undefined,
    query.q ? containsText(task.title, query.q) : undefined,
    query.assigneeId
      ? exists(
          db
            .select({ one: sql`1` })
            .from(taskAssignee)
            .where(
              and(eq(taskAssignee.taskId, task.id), eq(taskAssignee.userId, query.assigneeId)),
            ),
        )
      : undefined,
  ];
  const where = and(...filters);
  const order = query.order === 'asc' ? asc : desc;
  const sortColumn =
    query.sort === 'priority'
      ? PRIORITY_RANK
      : query.sort === 'dueDate'
        ? task.dueDate
        : query.sort === 'updatedAt'
          ? task.updatedAt
          : task.createdAt;

  const [items, [totalRow]] = await Promise.all([
    db
      .select()
      .from(task)
      .where(where)
      .orderBy(order(sortColumn), order(task.id))
      .limit(query.pageSize)
      .offset(pageOffset(query.page, query.pageSize)),
    db.select({ total: count() }).from(task).where(where),
  ]);
  return { items, total: totalRow?.total ?? 0 };
}

export async function update(
  db: Executor,
  id: string,
  values: Partial<Omit<TaskInsert, 'projectId' | 'createdById'>>,
): Promise<TaskRow | undefined> {
  const [row] = await db.update(task).set(values).where(eq(task.id, id)).returning();
  return row;
}

export async function remove(db: Executor, id: string): Promise<void> {
  await db.delete(task).where(eq(task.id, id));
}

export async function assigneesFor(
  db: Executor,
  taskIds: string[],
): Promise<Map<string, TaskAssigneeView[]>> {
  const result = new Map<string, TaskAssigneeView[]>(taskIds.map((id) => [id, []]));
  if (taskIds.length === 0) return result;
  const rows = await db
    .select({ taskId: taskAssignee.taskId, userId: user.id, name: user.name, image: user.image })
    .from(taskAssignee)
    .innerJoin(user, eq(user.id, taskAssignee.userId))
    .where(inArray(taskAssignee.taskId, taskIds))
    .orderBy(asc(taskAssignee.assignedAt));
  for (const { taskId, ...assignee } of rows) result.get(taskId)?.push(assignee);
  return result;
}

export async function insertAssignees(
  db: Executor,
  taskId: string,
  userIds: string[],
  assignedById: string,
): Promise<void> {
  if (userIds.length === 0) return;
  await db.insert(taskAssignee).values(userIds.map((userId) => ({ taskId, userId, assignedById })));
}

export async function removeAssignee(db: Executor, taskId: string, userId: string) {
  const rows = await db
    .delete(taskAssignee)
    .where(and(eq(taskAssignee.taskId, taskId), eq(taskAssignee.userId, userId)))
    .returning({ userId: taskAssignee.userId });
  return rows.length > 0;
}

/**
 * Of the given user ids, returns those allowed to be assigned in this project:
 * workspace owners/admins, or workspace members who are project members.
 */
export async function filterAssignable(
  db: Executor,
  workspaceId: string,
  projectId: string,
  userIds: string[],
): Promise<Set<string>> {
  if (userIds.length === 0) return new Set();
  const rows = await db
    .select({ userId: workspaceMember.userId, role: workspaceMember.role, pm: projectMember.id })
    .from(workspaceMember)
    .leftJoin(
      projectMember,
      and(eq(projectMember.userId, workspaceMember.userId), eq(projectMember.projectId, projectId)),
    )
    .where(
      and(eq(workspaceMember.workspaceId, workspaceId), inArray(workspaceMember.userId, userIds)),
    );
  return new Set(rows.filter((r) => r.role !== 'member' || r.pm !== null).map((r) => r.userId));
}

export async function insertActivity(
  db: Executor,
  values: {
    taskId: string;
    actorId: string;
    type: TaskActivityType;
    data?: Record<string, unknown> | null;
  },
): Promise<void> {
  await db.insert(taskActivity).values({ ...values, data: values.data ?? null });
}

export async function listActivity(
  db: Executor,
  taskId: string,
  page: number,
  pageSize: number,
): Promise<{ items: TaskActivityRow[]; total: number }> {
  const where = eq(taskActivity.taskId, taskId);
  const [items, [totalRow]] = await Promise.all([
    db
      .select()
      .from(taskActivity)
      .where(where)
      .orderBy(desc(taskActivity.createdAt), desc(insertionOrder(taskActivity)))
      .limit(pageSize)
      .offset(pageOffset(page, pageSize)),
    db.select({ total: count() }).from(taskActivity).where(where),
  ]);
  return { items, total: totalRow?.total ?? 0 };
}

const commentColumns = {
  id: taskComment.id,
  taskId: taskComment.taskId,
  authorId: taskComment.authorId,
  authorName: user.name,
  body: taskComment.body,
  createdAt: taskComment.createdAt,
  updatedAt: taskComment.updatedAt,
};

export async function listComments(
  db: Executor,
  taskId: string,
  page: number,
  pageSize: number,
): Promise<{ items: TaskCommentView[]; total: number }> {
  const where = eq(taskComment.taskId, taskId);
  const [items, [totalRow]] = await Promise.all([
    db
      .select(commentColumns)
      .from(taskComment)
      .leftJoin(user, eq(user.id, taskComment.authorId))
      .where(where)
      .orderBy(asc(taskComment.createdAt), asc(insertionOrder(taskComment)))
      .limit(pageSize)
      .offset(pageOffset(page, pageSize)),
    db.select({ total: count() }).from(taskComment).where(where),
  ]);
  return { items, total: totalRow?.total ?? 0 };
}

export async function insertComment(
  db: Executor,
  values: { taskId: string; authorId: string; body: string },
) {
  const [row] = await db.insert(taskComment).values(values).returning();
  if (!row) throw new Error('Comment insert returned no row');
  return row;
}

/** Scoped by task id so a comment id from another task never matches. */
export async function findComment(db: Executor, taskId: string, commentId: string) {
  const [row] = await db
    .select()
    .from(taskComment)
    .where(and(eq(taskComment.id, commentId), eq(taskComment.taskId, taskId)))
    .limit(1);
  return row;
}

export async function removeComment(db: Executor, commentId: string): Promise<void> {
  await db.delete(taskComment).where(eq(taskComment.id, commentId));
}
