import { sql } from 'drizzle-orm';
import { index, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { createdAt, id, timestamp, updatedAt } from './_shared';
import { user } from './auth';
import { WORKSPACE_ROLES, INVITATION_STATUSES } from '@begin/validators/enums';

export const workspace = sqliteTable('workspace', {
  id: id(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description'),
  createdById: text('created_by_id').references(() => user.id, { onDelete: 'set null' }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const workspaceMember = sqliteTable(
  'workspace_member',
  {
    id: id(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    role: text('role', { enum: WORKSPACE_ROLES }).notNull().default('member'),
    joinedAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('workspace_member_workspace_user_uq').on(t.workspaceId, t.userId),
    index('workspace_member_user_idx').on(t.userId),
  ],
);

/**
 * Only a SHA-256 hash of the invitation token is stored; the raw token is returned once
 * to the inviter. At most one pending invitation may exist per workspace and email.
 */
export const workspaceInvitation = sqliteTable(
  'workspace_invitation',
  {
    id: id(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    role: text('role', { enum: WORKSPACE_ROLES }).notNull().default('member'),
    /** Not used any more: people accept with their own account. The column still needs a value. */
    tokenHash: text('token_hash')
      .notNull()
      .unique()
      .$defaultFn(() => crypto.randomUUID()),
    status: text('status', { enum: INVITATION_STATUSES }).notNull().default('pending'),
    invitedById: text('invited_by_id').references(() => user.id, { onDelete: 'set null' }),
    expiresAt: timestamp('expires_at').notNull(),
    acceptedAt: timestamp('accepted_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('workspace_invitation_workspace_idx').on(t.workspaceId),
    index('workspace_invitation_email_idx').on(t.email),
    uniqueIndex('workspace_invitation_pending_uq')
      .on(t.workspaceId, t.email)
      .where(sql`${t.status} = 'pending'`),
  ],
);
