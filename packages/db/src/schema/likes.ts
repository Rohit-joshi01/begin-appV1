/**
 * Likes on feed posts (the heart on Today). `targetId` is a project id (`kind: venture`) or a
 * task id (`kind: ask`), as in `saved_item`; it is not a foreign key because it points at either
 * table. The post's creator is notified once per person who likes it.
 */
import { index, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { SAVED_KINDS } from '@begin/validators/enums';
import { createdAt, id } from './_shared';
import { user } from './auth';

export const postLike = sqliteTable(
  'post_like',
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
    uniqueIndex('post_like_user_target_uq').on(t.userId, t.kind, t.targetId),
    index('post_like_user_created_idx').on(t.userId, t.createdAt),
    index('post_like_target_idx').on(t.kind, t.targetId),
  ],
);
