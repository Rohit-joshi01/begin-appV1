import type { Database } from '@begin/db';
import type {
  CreateTaskInput,
  ListTasksQuery,
  PaginationQuery,
  TaskStatus,
  UpdateTaskInput,
} from '@begin/validators';
import { requireProjectAccess, requireTaskAccess, type ProjectRow } from '../../lib/access';
import { toDate } from '../../lib/dates';
import { duplicateSince } from '../../lib/duplicates';
import {
  conflict,
  forbidden,
  notFound,
  validationError,
  withUniqueConflict,
} from '../../lib/errors';
import { buildPageMeta, type Page } from '../../lib/pagination';
import { canDeleteAuthoredItem } from '../../lib/permissions';
import { notify } from '../notifications/notifications.service';
import * as repo from './tasks.repository';
import type { TaskActivityRow, TaskCommentView, TaskRow, TaskView } from './tasks.types';

/** `completedAt` follows the status: set when a task becomes done, cleared otherwise. */
export function completedAtFor(
  status: TaskStatus,
  previous: { status: TaskStatus; completedAt: Date | null } | null,
  now: Date,
): Date | null {
  if (status !== 'done') return null;
  if (previous?.status === 'done' && previous.completedAt) return previous.completedAt;
  return now;
}

async function assertAssignable(db: Database, project: ProjectRow, userIds: string[]) {
  const unique = [...new Set(userIds)];
  const allowed = await repo.filterAssignable(db, project.workspaceId, project.id, unique);
  const rejected = unique.filter((id) => !allowed.has(id));
  if (rejected.length > 0) {
    throw validationError('Assignees must be members of the project', [
      { path: 'assigneeIds', message: `Not assignable: ${rejected.join(', ')}` },
    ]);
  }
  return unique;
}

async function withAssignees(db: Database, row: TaskRow): Promise<TaskView> {
  const map = await repo.assigneesFor(db, [row.id]);
  return { ...row, assignees: map.get(row.id) ?? [] };
}

async function notifyAssigned(db: Database, actorId: string, row: TaskRow, userIds: string[]) {
  for (const userId of userIds) {
    if (userId === actorId) continue;
    await notify(db, {
      userId,
      type: 'task_assigned',
      title: `You were assigned: ${row.title}`,
      data: { taskId: row.id, projectId: row.projectId },
    });
  }
}

export async function createTask(
  db: Database,
  actorId: string,
  projectId: string,
  input: CreateTaskInput,
  now = new Date(),
): Promise<TaskView> {
  const { project } = await requireProjectAccess(db, projectId, actorId, 'contribute');
  const assigneeIds = await assertAssignable(db, project, input.assigneeIds ?? []);
  const status = input.status ?? 'todo';

  const values = {
    projectId,
    title: input.title,
    description: input.description ?? null,
    status,
    priority: input.priority,
    dueDate: toDate(input.dueDate) ?? null,
    completedAt: completedAtFor(status, null, now),
    createdById: actorId,
  };

  // Write transactions run one after the other, so the same request sent twice creates one.
  const row = await db.transaction(async (tx) => {
    if (await repo.createdSince(tx, values, duplicateSince())) {
      throw conflict('You already posted this a moment ago.');
    }
    const created = await repo.insert(tx, values);
    await repo.insertAssignees(tx, created.id, assigneeIds, actorId);
    await repo.insertActivity(tx, { taskId: created.id, actorId, type: 'created' });
    return created;
  });
  await notifyAssigned(db, actorId, row, assigneeIds);
  return withAssignees(db, row);
}

export async function listTasks(
  db: Database,
  userId: string,
  projectId: string,
  query: ListTasksQuery,
): Promise<Page<TaskView>> {
  await requireProjectAccess(db, projectId, userId, 'view');
  const { items, total } = await repo.listInProject(db, projectId, query);
  const assignees = await repo.assigneesFor(
    db,
    items.map((t) => t.id),
  );
  return {
    items: items.map((t) => ({ ...t, assignees: assignees.get(t.id) ?? [] })),
    meta: buildPageMeta(query.page, query.pageSize, total),
  };
}

export async function getTask(db: Database, userId: string, taskId: string): Promise<TaskView> {
  const { task } = await requireTaskAccess(db, taskId, userId, 'view');
  return withAssignees(db, task);
}

export async function updateTask(
  db: Database,
  actorId: string,
  taskId: string,
  input: UpdateTaskInput,
  now = new Date(),
): Promise<TaskView> {
  const { task } = await requireTaskAccess(db, taskId, actorId, 'contribute');
  const statusChanged = input.status !== undefined && input.status !== task.status;

  const row = await db.transaction(async (tx) => {
    const updated = await repo.update(tx, taskId, {
      title: input.title,
      description: input.description,
      priority: input.priority,
      dueDate: toDate(input.dueDate),
      ...(input.status !== undefined && {
        status: input.status,
        completedAt: completedAtFor(input.status, task, now),
      }),
    });
    if (statusChanged) {
      await repo.insertActivity(tx, {
        taskId,
        actorId,
        type: 'status_changed',
        data: { from: task.status, to: input.status },
      });
    }
    const otherFields = Object.keys(input).filter(
      (k) => k !== 'status' && input[k as keyof UpdateTaskInput] !== undefined,
    );
    if (otherFields.length > 0) {
      await repo.insertActivity(tx, {
        taskId,
        actorId,
        type: 'updated',
        data: { fields: otherFields },
      });
    }
    return updated;
  });
  if (!row) throw notFound('Task');
  return withAssignees(db, row);
}

export async function deleteTask(db: Database, actorId: string, taskId: string): Promise<void> {
  const { task, access } = await requireTaskAccess(db, taskId, actorId, 'contribute');
  if (!canDeleteAuthoredItem(access, task.createdById, actorId)) {
    throw forbidden('Only the task creator or a project manager can delete this task');
  }
  await repo.remove(db, taskId);
}

export async function addAssignee(
  db: Database,
  actorId: string,
  taskId: string,
  userId: string,
): Promise<TaskView> {
  const { task, project } = await requireTaskAccess(db, taskId, actorId, 'contribute');
  await assertAssignable(db, project, [userId]);
  await withUniqueConflict('User is already assigned to this task', () =>
    db.transaction(async (tx) => {
      await repo.insertAssignees(tx, taskId, [userId], actorId);
      await repo.insertActivity(tx, { taskId, actorId, type: 'assigned', data: { userId } });
    }),
  );
  await notifyAssigned(db, actorId, task, [userId]);
  return withAssignees(db, task);
}

export async function removeAssignee(
  db: Database,
  actorId: string,
  taskId: string,
  userId: string,
): Promise<TaskView> {
  const { task } = await requireTaskAccess(db, taskId, actorId, 'contribute');
  await db.transaction(async (tx) => {
    if (!(await repo.removeAssignee(tx, taskId, userId))) throw notFound('Assignee');
    await repo.insertActivity(tx, { taskId, actorId, type: 'unassigned', data: { userId } });
  });
  return withAssignees(db, task);
}

export async function listComments(
  db: Database,
  userId: string,
  taskId: string,
  query: PaginationQuery,
): Promise<Page<TaskCommentView>> {
  await requireTaskAccess(db, taskId, userId, 'view');
  const { items, total } = await repo.listComments(db, taskId, query.page, query.pageSize);
  return { items, meta: buildPageMeta(query.page, query.pageSize, total) };
}

export async function addComment(
  db: Database,
  actor: { id: string; name: string },
  taskId: string,
  body: string,
): Promise<TaskCommentView> {
  const { task } = await requireTaskAccess(db, taskId, actor.id, 'contribute');
  const comment = await db.transaction(async (tx) => {
    const row = await repo.insertComment(tx, { taskId, authorId: actor.id, body });
    await repo.insertActivity(tx, {
      taskId,
      actorId: actor.id,
      type: 'commented',
      data: { commentId: row.id },
    });
    return row;
  });

  const assignees = (await repo.assigneesFor(db, [taskId])).get(taskId) ?? [];
  for (const a of assignees) {
    if (a.userId === actor.id) continue;
    await notify(db, {
      userId: a.userId,
      type: 'task_commented',
      title: `New comment on ${task.title}`,
      data: { taskId, commentId: comment.id },
    });
  }
  return { ...comment, authorName: actor.name };
}

export async function deleteComment(
  db: Database,
  actorId: string,
  taskId: string,
  commentId: string,
): Promise<void> {
  const { access } = await requireTaskAccess(db, taskId, actorId, 'view');
  const comment = await repo.findComment(db, taskId, commentId);
  if (!comment) throw notFound('Comment');
  if (!canDeleteAuthoredItem(access, comment.authorId, actorId)) {
    throw forbidden('Only the author or a project manager can delete this comment');
  }
  await repo.removeComment(db, commentId);
}

export async function listActivity(
  db: Database,
  userId: string,
  taskId: string,
  query: PaginationQuery,
): Promise<Page<TaskActivityRow>> {
  await requireTaskAccess(db, taskId, userId, 'view');
  const { items, total } = await repo.listActivity(db, taskId, query.page, query.pageSize);
  return { items, meta: buildPageMeta(query.page, query.pageSize, total) };
}
