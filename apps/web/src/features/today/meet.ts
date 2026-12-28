import type { Availability } from '~/lib/profile-format';
import type { ProfileExtras } from '~/stores/local';
import type { PublicVenture } from '../ventures/public-ventures';

/** What Today's "Meet someone" column offers: people to team up with, or ventures to join. */
export type MeetMode = 'people' | 'ventures';

/**
 * Someone who came to join a team is shown ventures they could join; someone with an idea (or
 * both) is shown people to build it with. The onboarding choice is kept on the device, so on
 * another device "Open to join" on their page stands in for it.
 */
export function meetMode(
  start: ProfileExtras['start'],
  availability: Availability | null,
): MeetMode {
  if (start) return start === 'join' ? 'ventures' : 'people';
  return availability === 'Open to join' ? 'ventures' : 'people';
}

/**
 * Other teams' ventures to suggest, best first: ones asking for help, then ones whose topics
 * meet your skills or interests, otherwise newest first (the order Explore returns).
 */
export function venturesToJoin(
  ventures: readonly PublicVenture[],
  mine: { skills: readonly string[]; interests: readonly string[] },
): PublicVenture[] {
  const yours = new Set([...mine.skills, ...mine.interests].map((s) => s.toLowerCase()));
  const overlap = (v: PublicVenture) =>
    v.text.topics.filter((t) => yours.has(t.toLowerCase())).length;
  return ventures
    .filter((v) => v.workspaceId === null)
    .map((v, i) => ({ v, i, calls: v.openCallCount > 0 ? 1 : 0, match: overlap(v) }))
    .sort((a, b) => b.calls - a.calls || b.match - a.match || a.i - b.i)
    .map(({ v }) => v);
}
