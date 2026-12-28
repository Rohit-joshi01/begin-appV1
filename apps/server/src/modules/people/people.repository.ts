import { user, userInterest, userProfile, userSkill, type Executor } from '@begin/db';
import { and, asc, count, desc, eq, exists, inArray, or, sql, type SQL } from 'drizzle-orm';
import { pageOffset } from '../../lib/pagination';
import { containsText } from '../../lib/sql';
import { allowsIntros } from '../discovery/discovery.repository';
import { notBlockedWith } from '../safety/safety.repository';
import type { PeopleFilters, PersonSummary } from './people.types';

type TagFilters = Pick<PeopleFilters, 'skills' | 'interests'>;

/**
 * Public profiles `viewerId` may see. Each requested skill/interest must be present (AND
 * semantics), so adding filters narrows the result.
 */
export function visibleTo(db: Executor, viewerId: string, filters: TagFilters): SQL | undefined {
  const conditions: (SQL | undefined)[] = [
    eq(userProfile.isPublic, true),
    // Blocked people (either way) do not appear to each other.
    notBlockedWith(viewerId, userProfile.userId),
  ];
  for (const name of filters.skills) {
    conditions.push(
      exists(
        db
          .select({ one: sql`1` })
          .from(userSkill)
          .where(and(eq(userSkill.userId, userProfile.userId), eq(userSkill.name, name))),
      ),
    );
  }
  for (const name of filters.interests) {
    conditions.push(
      exists(
        db
          .select({ one: sql`1` })
          .from(userInterest)
          .where(and(eq(userInterest.userId, userProfile.userId), eq(userInterest.name, name))),
      ),
    );
  }
  return and(...conditions);
}

const personColumns = {
  userId: userProfile.userId,
  username: userProfile.username,
  name: user.name,
  image: user.image,
  headline: userProfile.headline,
  location: userProfile.location,
  allowsIntros: allowsIntros(userProfile.userId),
};
type PersonRow = Omit<PersonSummary, 'skills' | 'interests'>;

export async function listPublicProfiles(
  db: Executor,
  viewerId: string,
  filters: PeopleFilters,
): Promise<{ items: PersonSummary[]; total: number }> {
  const where = visibleTo(db, viewerId, filters);
  const [rows, [totalRow]] = await Promise.all([
    db
      .select(personColumns)
      .from(userProfile)
      .innerJoin(user, eq(user.id, userProfile.userId))
      .where(where)
      .orderBy(asc(user.name), asc(userProfile.userId))
      .limit(filters.pageSize)
      .offset(pageOffset(filters.page, filters.pageSize)),
    db
      .select({ total: count() })
      .from(userProfile)
      .innerJoin(user, eq(user.id, userProfile.userId))
      .where(where),
  ]);

  return { items: await withTags(db, rows), total: totalRow?.total ?? 0 };
}

/**
 * What a search compares, for everyone `viewerId` may see, by name. Past `limit` people, those
 * who contain `q` as typed come first, so they are never the ones left out.
 */
export function searchCandidates(
  db: Executor,
  viewerId: string,
  q: string,
  filters: TagFilters,
  limit: number,
) {
  const asTyped = or(
    containsText(user.name, q),
    containsText(userProfile.username, q),
    containsText(userProfile.headline, q),
  );
  const tags = (table: typeof userSkill | typeof userInterest) =>
    sql<
      string | null
    >`(select group_concat(${table.name}, ', ') from ${table} where ${table.userId} = ${userProfile.userId})`;
  return db
    .select({
      userId: userProfile.userId,
      name: user.name,
      username: userProfile.username,
      headline: userProfile.headline,
      bio: userProfile.bio,
      location: userProfile.location,
      skills: tags(userSkill),
      interests: tags(userInterest),
    })
    .from(userProfile)
    .innerJoin(user, eq(user.id, userProfile.userId))
    .where(visibleTo(db, viewerId, filters))
    .orderBy(desc(sql`coalesce(${asTyped}, 0)`), asc(user.name), asc(userProfile.userId))
    .limit(limit);
}

/** These people, in the order of `ids`. */
export async function findSummaries(db: Executor, ids: string[]): Promise<PersonSummary[]> {
  if (ids.length === 0) return [];
  const rows = await db
    .select(personColumns)
    .from(userProfile)
    .innerJoin(user, eq(user.id, userProfile.userId))
    .where(inArray(userProfile.userId, ids));
  const people = new Map((await withTags(db, rows)).map((p) => [p.userId, p]));
  return ids.flatMap((id) => people.get(id) ?? []);
}

async function withTags(db: Executor, rows: PersonRow[]): Promise<PersonSummary[]> {
  const ids = rows.map((r) => r.userId);
  const [skills, interests] =
    ids.length === 0
      ? [[], []]
      : await Promise.all([
          db
            .select({ userId: userSkill.userId, name: userSkill.name })
            .from(userSkill)
            .where(inArray(userSkill.userId, ids))
            .orderBy(asc(userSkill.name)),
          db
            .select({ userId: userInterest.userId, name: userInterest.name })
            .from(userInterest)
            .where(inArray(userInterest.userId, ids))
            .orderBy(asc(userInterest.name)),
        ]);

  const group = (list: { userId: string; name: string }[], id: string) =>
    list.filter((t) => t.userId === id).map((t) => t.name);

  return rows.map((r) => ({
    ...r,
    skills: group(skills, r.userId),
    interests: group(interests, r.userId),
  }));
}
