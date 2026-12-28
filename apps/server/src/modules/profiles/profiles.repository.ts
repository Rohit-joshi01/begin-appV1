import { socialLink, user, userInterest, userProfile, userSkill, type Executor } from '@begin/db';
import type { ProfileBanner, SocialPlatform } from '@begin/validators';
import { and, asc, eq, getTableColumns, type SQL } from 'drizzle-orm';
import { allowsIntros } from '../discovery/discovery.repository';
import type { ProfileTag, ProfileView } from './profiles.types';

async function loadProfile(db: Executor, where: SQL): Promise<ProfileView | undefined> {
  const { id: _id, ...profileColumns } = getTableColumns(userProfile);
  const [row] = await db
    .select({
      ...profileColumns,
      name: user.name,
      image: user.image,
      allowsIntros: allowsIntros(userProfile.userId),
    })
    .from(userProfile)
    .innerJoin(user, eq(user.id, userProfile.userId))
    .where(where)
    .limit(1);
  if (!row) return undefined;

  const [socialLinks, skills, interests] = await Promise.all([
    db
      .select({ id: socialLink.id, platform: socialLink.platform, url: socialLink.url })
      .from(socialLink)
      .where(eq(socialLink.userId, row.userId))
      .orderBy(asc(socialLink.platform)),
    db
      .select({ id: userSkill.id, name: userSkill.name })
      .from(userSkill)
      .where(eq(userSkill.userId, row.userId))
      .orderBy(asc(userSkill.name)),
    db
      .select({ id: userInterest.id, name: userInterest.name })
      .from(userInterest)
      .where(eq(userInterest.userId, row.userId))
      .orderBy(asc(userInterest.name)),
  ]);
  return { ...row, socialLinks, skills, interests };
}

export const findByUserId = (db: Executor, userId: string) =>
  loadProfile(db, eq(userProfile.userId, userId));

export const findByUsername = (db: Executor, username: string) =>
  loadProfile(db, eq(userProfile.username, username));

export async function profileExists(db: Executor, userId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: userProfile.id })
    .from(userProfile)
    .where(eq(userProfile.userId, userId))
    .limit(1);
  return Boolean(row);
}

export async function insertProfile(
  db: Executor,
  values: {
    userId: string;
    username: string;
    headline: string | null;
    bio: string | null;
    location: string | null;
    isPublic: boolean;
    banner: ProfileBanner;
  },
): Promise<void> {
  await db.insert(userProfile).values(values);
}

export async function updateProfile(
  db: Executor,
  userId: string,
  values: Partial<{
    username: string;
    headline: string | null;
    bio: string | null;
    location: string | null;
    isPublic: boolean;
    banner: ProfileBanner;
  }>,
): Promise<boolean> {
  const rows = await db
    .update(userProfile)
    .set(values)
    .where(eq(userProfile.userId, userId))
    .returning({ id: userProfile.id });
  return rows.length > 0;
}

export async function insertSocialLink(
  db: Executor,
  userId: string,
  platform: SocialPlatform,
  url: string,
) {
  const [row] = await db
    .insert(socialLink)
    .values({ userId, platform, url })
    .returning({ id: socialLink.id, platform: socialLink.platform, url: socialLink.url });
  if (!row) throw new Error('Social link insert returned no row');
  return row;
}

/** Deletes scoped by owner, so ids belonging to other users never match. */
export async function deleteSocialLink(db: Executor, userId: string, id: string) {
  const rows = await db
    .delete(socialLink)
    .where(and(eq(socialLink.id, id), eq(socialLink.userId, userId)))
    .returning({ id: socialLink.id });
  return rows.length > 0;
}

const tagTables = { skill: userSkill, interest: userInterest } as const;
export type TagKind = keyof typeof tagTables;

export async function insertTag(
  db: Executor,
  kind: TagKind,
  userId: string,
  name: string,
): Promise<ProfileTag> {
  const table = tagTables[kind];
  const [row] = await db
    .insert(table)
    .values({ userId, name })
    .returning({ id: table.id, name: table.name });
  if (!row) throw new Error('Tag insert returned no row');
  return row;
}

export async function deleteTag(db: Executor, kind: TagKind, userId: string, id: string) {
  const table = tagTables[kind];
  const rows = await db
    .delete(table)
    .where(and(eq(table.id, id), eq(table.userId, userId)))
    .returning({ id: table.id });
  return rows.length > 0;
}
