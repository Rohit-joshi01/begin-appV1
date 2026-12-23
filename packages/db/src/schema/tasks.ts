import { index, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { createdAt, id, timestamp, updatedAt } from './_shared';
import { user } from './auth';
import { project } from './projects';
import { TASK_STATUSES, TASK_PRIORITIES, TASK_ACTIVITY_TYPES } from '@begin/validators/enums';

export const task = sqliteTable(
  'task',
  {
    id: id(),
    projectId: text('project_id')
      .notNull()
      .references(() => project.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description'),
    status: text('status', { enum: TASK_STATUSES }).notNull().default('todo'),
    priority: text('priority', { enum: TASK_PRIORITIES }).notNull().default('medium'),
    dueDate: timestamp('due_date'),
    completedAt: timestamp('completed_at'),
    createdById: text('created_by_id').references(() => user.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('task_project_status_idx').on(t.projectId, t.status),
    index('task_project_priority_idx').on(t.projectId, t.priority),
  ],
);

export const taskAssignee = sqliteTable(
  'task_assignee',
  {
    taskId: text('task_id')
      .notNull()
      .references(() => task.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    assignedById: text('assigned_by_id').references(() => user.id, { onDelete: 'set null' }),
    assignedAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.taskId, t.userId] }),
    index('task_assignee_user_idx').on(t.userId),
  ],
);

export const taskComment = sqliteTable(
  'task_comment',
  {
    id: id(),
    taskId: text('task_id')
      .notNull()
      .references(() => task.id, { onDelete: 'cascade' }),
    authorId: text('author_id').references(() => user.id, { onDelete: 'set null' }),
    body: text('body').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('task_comment_task_idx').on(t.taskId, t.createdAt)],
);

/** Append-only audit trail. `data` holds a small JSON payload describing the change. */
export const taskActivity = sqliteTable(
  'task_activity',
  {
    id: id(),
    taskId: text('task_id')
      .notNull()
      .references(() => task.id, { onDelete: 'cascade' }),
    actorId: text('actor_id').references(() => user.id, { onDelete: 'set null' }),
    type: text('type', { enum: TASK_ACTIVITY_TYPES }).notNull(),
    data: text('data', { mode: 'json' }).$type<Record<string, unknown>>(),
    createdAt: createdAt(),
  },
  (t) => [index('task_activity_task_idx').on(t.taskId, t.createdAt)],
);
