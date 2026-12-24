import type { ApiClient } from '~/lib/api';
import { unwrap, unwrapPage, type PageMeta } from '~/lib/api-error';
import { firstName } from '~/lib/character';
import { parseBio, parseHeadline, type HeadlineParts } from '~/lib/profile-format';
import { NEEDS, type NeedKey } from '~/stores/people';
import type { PersonSummary, Profile } from '~/types/api';

/** The largest page the API serves; campuses in this phase fit in one page. */
const PAGE_SIZE = 100;

export async function fetchPeople(
  api: ApiClient,
  q = '',
): Promise<{ items: PersonSummary[]; meta: PageMeta }> {
  const query: { pageSize: string; q?: string } = { pageSize: String(PAGE_SIZE) };
  if (q.trim()) query.q = q.trim();
  return unwrapPage(api.api.v1.people.$get({ query }));
}

export async function fetchPerson(api: ApiClient, userId: string): Promise<Profile> {
  return unwrap(api.api.v1.people[':userId'].$get({ param: { userId } }));
}

export interface Person extends PersonSummary {
  head: HeadlineParts;
}

export function toPerson(p: PersonSummary): Person {
  return { ...p, head: parseHeadline(p.headline) };
}

export interface Match {
  person: Person;
  score: number;
  /** The skill that makes them a match, shown as "Why you two". */
  reason: string | null;
}

function skillMatching(skills: readonly string[], need: NeedKey): string | null {
  const words = NEEDS.find((n) => n.key === need)?.words ?? [];
  // Words match at the start of a word, so "ui" matches "UI design" but not "arduino".
  const patterns = words.map((w) => new RegExp(`\\b${w}`, 'i'));
  return skills.find((s) => patterns.some((p) => p.test(s))) ?? null;
}

/**
 * Ranks people for "I need [someone who designs] ... about [3 h a week]": a matching skill
 * matters most, then being open to join, then weekly hours close to the ask, then sharing
 * the viewer's college. Everything comes from real profile data.
 */
export function rankPeople(
  people: readonly PersonSummary[],
  opts: {
    need: NeedKey;
    hours: number;
    selfId: string | undefined;
    college: string | null | undefined;
  },
): Match[] {
  const college = opts.college?.trim().toLowerCase();
  return people
    .filter((p) => p.userId !== opts.selfId)
    .map((summary) => {
      const person = toPerson(summary);
      const reason = skillMatching(person.skills, opts.need);
      let score = reason ? 100 : 0;
      if (person.head.availability === 'Open to join') score += 20;
      if (person.head.availability === 'Looking for co-founder') score += 10;
      if (person.head.hours !== null)
        score += Math.max(0, 15 - Math.abs(person.head.hours - opts.hours) * 3);
      if (college && person.location?.trim().toLowerCase() === college) score += 12;
      if (person.skills.length > 0) score += 2;
      return { person, score, reason };
    })
    .sort((a, b) => b.score - a.score || a.person.name.localeCompare(b.person.name));
}

export function whyYouTwo(match: Pick<Match, 'person' | 'reason'>): string {
  const name = firstName(match.person.name);
  const skill = match.reason ?? match.person.skills[0];
  return skill ? `${name} can help with ${skill}.` : `${name} is on your campus.`;
}

/** The prefilled note in the Say hello dialog, built from the current sentence. */
export function helloNote(
  name: string,
  need: NeedKey,
  hours: number,
  ventureName: string | null,
): string {
  const verb = NEEDS.find((n) => n.key === need)?.verb ?? 'can help';
  const what = ventureName ? `on ${ventureName}` : 'on an idea';
  return `Hi ${firstName(name)}, I'm working ${what} and need someone who ${verb}. About ${hours} hours a week. Want to have a look?`;
}

export function inTheirWords(profile: Profile | undefined): {
  about: string;
  lookingFor: string[];
} {
  return parseBio(profile?.bio);
}
