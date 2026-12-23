import { index, primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { createdAt, id, timestamp, updatedAt } from './_shared';
import { project } from './projects';
import { task } from './tasks';
import { MILESTONE_STATUSES } from '@begin/validators/enums';

export const milestone = sqliteTable(
  'milestone',
  {
    id: id(),
    projectId: text('project_id')
      .notNull()
      .references(() => project.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description'),
    status: text('status', { enum: MILESTONE_STATUSES }).notNull().default('open'),
    dueDate: timestamp('due_date'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('milestone_project_idx').on(t.projectId)],
);

/** A task belongs to at most one milestone. */
export const milestoneTask = sqliteTable(
  'milestone_task',
  {
    milestoneId: text('milestone_id')
      .notNull()
      .references(() => milestone.id, { onDelete: 'cascade' }),
    taskId: text('task_id')
      .notNull()
      .references(() => task.id, { onDelete: 'cascade' }),
    addedAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.milestoneId, t.taskId] }),
    uniqueIndex('milestone_task_task_uq').on(t.taskId),
  ],
);
