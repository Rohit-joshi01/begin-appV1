import { index, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { createdAt, id, updatedAt } from './_shared';
import { user } from './auth';
import { workspace } from './workspaces';
import { PROJECT_STATUSES, PROJECT_VISIBILITIES, PROJECT_ROLES } from '@begin/validators/enums';

export const projectCategory = sqliteTable(
  'project_category',
  {
    id: id(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    color: text('color'),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('project_category_workspace_name_uq').on(t.workspaceId, t.name)],
);

export const project = sqliteTable(
  'project',
  {
    id: id(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    categoryId: text('category_id').references(() => projectCategory.id, {
      onDelete: 'set null',
    }),
    name: text('name').notNull(),
    description: text('description'),
    status: text('status', { enum: PROJECT_STATUSES }).notNull().default('active'),
    visibility: text('visibility', { enum: PROJECT_VISIBILITIES }).notNull().default('workspace'),
    createdById: text('created_by_id').references(() => user.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('project_workspace_idx').on(t.workspaceId),
    index('project_category_idx').on(t.categoryId),
    uniqueIndex('project_workspace_name_uq').on(t.workspaceId, t.name),
  ],
);

export const projectMember = sqliteTable(
  'project_member',
  {
    id: id(),
    projectId: text('project_id')
      .notNull()
      .references(() => project.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    role: text('role', { enum: PROJECT_ROLES }).notNull().default('member'),
    addedAt: createdAt(),
  },
  (t) => [
    uniqueIndex('project_member_project_user_uq').on(t.projectId, t.userId),
    index('project_member_user_idx').on(t.userId),
  ],
);
