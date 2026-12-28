import { userInterest, userSkill, type Database } from '@begin/db';
import { parseHeadline } from '@begin/validators';
import { MAX_SEARCH_CANDIDATES } from '../../lib/pagination';
import * as repo from './search.repository';

/** Enough to suggest from, and small enough to send once and keep in the browser. */
const MAX_TERMS = 2000;

/** Different terms, most common first; the first spelling wins. */
function mostCommon(terms: Iterable<readonly [term: string, times: number]>): string[] {
  const known = new Map<string, { term: string; times: number }>();
  for (const [raw, times] of terms) {
    const term = raw.trim();
    if (!term) continue;
    const entry = known.get(term.toLowerCase());
    if (entry) entry.times += times;
    else known.set(term.toLowerCase(), { term, times });
  }
  return [...known.values()]
    .sort((a, b) => b.times - a.times)
    .slice(0, MAX_TERMS)
    .map((t) => t.term);
}

/** Topics are kept as a line in the description (docs/frontend-integration.md). */
const topicsOf = (description: string | null) =>
  (/^Topics:(.*)$/im.exec(description ?? '')?.[1] ?? '').split(',');

/**
 * The names, skills, interests, fields of study and topics the caller can find by searching.
 * Long texts are left out: their words are found by a search, but make poor suggestions.
 */
export async function searchTerms(
  db: Database,
  viewerId: string,
): Promise<{ people: string[]; ventures: string[] }> {
  const [people, skills, interests, ventures] = await Promise.all([
    repo.namesAndHeadlines(db, viewerId, MAX_SEARCH_CANDIDATES),
    repo.tagCounts(db, viewerId, userSkill, MAX_TERMS),
    repo.tagCounts(db, viewerId, userInterest, MAX_TERMS),
    repo.ventureTexts(db, viewerId, MAX_SEARCH_CANDIDATES),
  ]);
  return {
    people: mostCommon([
      ...[...skills, ...interests].map((t) => [t.name, t.people] as const),
      ...people.flatMap((p) => [
        [p.name, 1] as const,
        [parseHeadline(p.headline).branch, 1] as const,
      ]),
    ]),
    ventures: mostCommon(
      ventures.flatMap((v) => [v.name, ...topicsOf(v.description)].map((t) => [t, 1] as const)),
    ),
  };
}
