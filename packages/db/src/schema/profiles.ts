import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { createdAt, id, updatedAt } from './_shared';
import { user } from './auth';
import { DEFAULT_PROFILE_BANNER, PROFILE_BANNERS, SOCIAL_PLATFORMS } from '@begin/validators/enums';

export const userProfile = sqliteTable(
  'user_profile',
  {
    id: id(),
    userId: text('user_id')
      .notNull()
      .unique()
      .references(() => user.id, { onDelete: 'cascade' }),
    username: text('username').notNull().unique(),
    headline: text('headline'),
    bio: text('bio'),
    location: text('location'),
    isPublic: integer('is_public', { mode: 'boolean' }).notNull().default(true),
    /** One of PROFILE_BANNERS: a preset gradient, never an uploaded image. */
    banner: text('banner', { enum: PROFILE_BANNERS }).notNull().default(DEFAULT_PROFILE_BANNER),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('user_profile_public_idx').on(t.isPublic)],
);

export const socialLink = sqliteTable(
  'social_link',
  {
    id: id(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    platform: text('platform', { enum: SOCIAL_PLATFORMS }).notNull(),
    url: text('url').notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('social_link_user_platform_uq').on(t.userId, t.platform)],
);

/** Skill names are stored lower-cased so filtering and uniqueness are case-insensitive. */
export const userSkill = sqliteTable(
  'user_skill',
  {
    id: id(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('user_skill_user_name_uq').on(t.userId, t.name),
    index('user_skill_name_idx').on(t.name),
  ],
);

export const userInterest = sqliteTable(
  'user_interest',
  {
    id: id(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('user_interest_user_name_uq').on(t.userId, t.name),
    index('user_interest_name_idx').on(t.name),
  ],
);
