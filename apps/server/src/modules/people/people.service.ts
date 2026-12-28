import type { Database } from '@begin/db';
import { parseCsv, searchByText, type SearchPeopleQuery } from '@begin/validators';
import { buildPageMeta, MAX_SEARCH_CANDIDATES, pageOffset, type Page } from '../../lib/pagination';
import { getProfileByUserId } from '../profiles/profiles.service';
import type { ProfileView } from '../profiles/profiles.types';
import * as repo from './people.repository';
import type { PersonSummary } from './people.types';

export async function searchPeople(
  db: Database,
  viewerId: string,
  query: SearchPeopleQuery,
): Promise<Page<PersonSummary>> {
  const { q, page, pageSize } = query;
  const tags = { skills: parseCsv(query.skills), interests: parseCsv(query.interests) };
  if (!q) {
    const { items, total } = await repo.listPublicProfiles(db, viewerId, {
      ...tags,
      page,
      pageSize,
    });
    return { items, meta: buildPageMeta(page, pageSize, total) };
  }
  const candidates = await repo.searchCandidates(db, viewerId, q, tags, MAX_SEARCH_CANDIDATES);
  const found = searchByText(q, candidates, (p) => [
    { text: p.name, weight: 5 },
    { text: p.username, weight: 4 },
    { text: p.skills, weight: 4 },
    { text: p.interests, weight: 2 },
    { text: p.headline, weight: 2 },
    { text: p.location, weight: 1 },
    { text: p.bio, weight: 1 },
  ]);
  const start = pageOffset(page, pageSize);
  const ids = found.slice(start, start + pageSize).map((p) => p.userId);
  return {
    items: await repo.findSummaries(db, ids),
    meta: buildPageMeta(page, pageSize, found.length),
  };
}

export function getPerson(db: Database, viewerId: string, userId: string): Promise<ProfileView> {
  return getProfileByUserId(db, viewerId, userId);
}
