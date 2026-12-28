import type { userInterest, userSkill } from '@begin/db';
import { project, user, userProfile, type Executor } from '@begin/db';
import { and, asc, count, desc, eq, ne, type SQL } from 'drizzle-orm';
import { visibleTo as visiblePeople } from '../people/people.repository';
import { visibleTo as visibleVentures } from '../ventures/ventures.repository';

/** The people a search can find: not the caller, who is never in their own results. */
const others = (db: Executor, viewerId: string): SQL | undefined =>
  and(visiblePeople(db, viewerId, { skills: [], interests: [] }), ne(userProfile.userId, viewerId));

export function namesAndHeadlines(db: Executor, viewerId: string, limit: number) {
  return db
    .select({ name: user.name, headline: userProfile.headline })
    .from(userProfile)
    .innerJoin(user, eq(user.id, userProfile.userId))
    .where(others(db, viewerId))
    .orderBy(asc(user.name), asc(userProfile.userId))
    .limit(limit);
}

/** Skills or interests with how many visible people have them, most common first. */
export function tagCounts(
  db: Executor,
  viewerId: string,
  table: typeof userSkill | typeof userInterest,
  limit: number,
) {
  const people = count();
  return db
    .select({ name: table.name, people })
    .from(table)
    .innerJoin(userProfile, eq(userProfile.userId, table.userId))
    .where(others(db, viewerId))
    .groupBy(table.name)
    .orderBy(desc(people), asc(table.name))
    .limit(limit);
}

export function ventureTexts(db: Executor, viewerId: string, limit: number) {
  return db
    .select({ name: project.name, description: project.description })
    .from(project)
    .where(visibleVentures(db, viewerId))
    .orderBy(desc(project.createdAt), desc(project.id))
    .limit(limit);
}
