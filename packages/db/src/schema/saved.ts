/**
 * Posts a person saved to their account (Today → Save, listed in Settings → Saved), so saves
 * follow them across devices. `targetId` is a project id (`kind: venture`) or a task id
 * (`kind: ask`); it is not a foreign key because it points at either table, so the API skips
 * targets that no longer exist or that the person can no longer see.
 */
import { index, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { SAVED_KINDS } from '@begin/validators/enums';
import { createdAt, id } from './_shared';
import { user } from './auth';

export const savedItem = sqliteTable(
  'saved_item',
  {
    id: id(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: SAVED_KINDS }).notNull(),
    targetId: text('target_id').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('saved_item_user_target_uq').on(t.userId, t.kind, t.targetId),
    index('saved_item_user_created_idx').on(t.userId, t.createdAt),
  ],
);
