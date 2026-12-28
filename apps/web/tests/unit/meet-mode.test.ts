import { describe, expect, it } from 'vitest';
import { meetMode, venturesToJoin } from '~/features/today/meet';
import type { PublicVenture } from '~/features/ventures/public-ventures';

const venture = (id: string, over: Partial<PublicVenture> = {}): PublicVenture => ({
  id,
  workspaceId: null,
  name: id,
  text: { oneLine: '', problem: '', idea: '', topics: [] },
  stageIndex: 0,
  openCallCount: 0,
  leads: [],
  ...over,
});

describe("Today's Meet someone column", () => {
  it('shows ventures to people who came to join a team, and people to everyone else', () => {
    expect(meetMode('join', null)).toBe('ventures');
    expect(meetMode('idea', 'Open to join')).toBe('people');
    expect(meetMode('both', null)).toBe('people');
    // On another device the onboarding choice is unknown: their status stands in for it.
    expect(meetMode(null, 'Open to join')).toBe('ventures');
    expect(meetMode(null, 'Looking for co-founder')).toBe('people');
    expect(meetMode(null, null)).toBe('people');
  });

  it('suggests other teams asking for help first, then ventures on your topics', () => {
    const list = [
      venture('newest'),
      venture('mine', { workspaceId: 'w1', openCallCount: 3 }),
      venture('on-topic', { text: { oneLine: '', problem: '', idea: '', topics: ['Robotics'] } }),
      venture('hiring', { openCallCount: 2 }),
    ];
    expect(venturesToJoin(list, { skills: ['robotics'], interests: [] }).map((v) => v.id)).toEqual([
      'hiring',
      'on-topic',
      'newest',
    ]);
  });
});
