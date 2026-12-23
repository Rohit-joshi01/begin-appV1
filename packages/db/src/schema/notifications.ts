import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { createdAt, id, timestamp, updatedAt } from './_shared';
import { user } from './auth';
import { NOTIFICATION_TYPES } from '@begin/validators/enums';

export const notification = sqliteTable(
  'notification',
  {
    id: id(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    type: text('type', { enum: NOTIFICATION_TYPES }).notNull(),
    title: text('title').notNull(),
    body: text('body'),
    data: text('data', { mode: 'json' }).$type<Record<string, string>>(),
    readAt: timestamp('read_at'),
    createdAt: createdAt(),
  },
  (t) => [index('notification_user_read_idx').on(t.userId, t.readAt, t.createdAt)],
);

/** Missing rows mean "default": in-app on, email off. */
export const notificationPreference = sqliteTable(
  'notification_preference',
  {
    id: id(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    type: text('type', { enum: NOTIFICATION_TYPES }).notNull(),
    inApp: integer('in_app', { mode: 'boolean' }).notNull().default(true),
    email: integer('email', { mode: 'boolean' }).notNull().default(false),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('notification_preference_user_type_uq').on(t.userId, t.type)],
);
