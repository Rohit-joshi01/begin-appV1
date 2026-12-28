import { describe, expect, it } from 'vitest';
import { buildingFor, groupByBuilding } from '~/features/people/campus';
import { helloNote, inTheirWords, rankPeople, toPerson, whyYouTwo } from '~/features/people/api';
import type { PersonSummary } from '~/types/api';

function person(
  over: Partial<PersonSummary> & Pick<PersonSummary, 'userId' | 'name'>,
): PersonSummary {
  return {
    username: over.userId,
    image: null,
    headline: null,
    location: null,
    skills: [],
    interests: [],
    allowsIntros: true,
    ...over,
  };
}

const people = [
  person({ userId: 'me', name: 'Self', skills: ['figma'] }),
  person({
    userId: 'dev',
    name: 'Dev Patel',
    skills: ['motion', 'figma'],
    headline: 'Design · 2nd year · 3 h a week · Open to join',
    location: 'Galotias University',
  }),
  person({
    userId: 'aarav',
    name: 'Aarav Menon',
    skills: ['react'],
    headline: 'CSE · 3 h a week · Open to join',
  }),
  person({
    userId: 'ishaan',
    name: 'Ishaan Rao',
    skills: ['figma'],
    headline: '10 h a week · Looking for co-founder',
  }),
  person({ userId: 'zed', name: 'Zed', skills: [] }),
];

describe('rankPeople', () => {
  const ranked = rankPeople(people, {
    need: 'design',
    hours: 3,
    selfId: 'me',
    college: 'galotias university',
  });

  it('never suggests the viewer', () => {
    expect(ranked.map((m) => m.person.userId)).not.toContain('me');
  });

  it('puts a matching skill first, then availability, hours and college', () => {
    expect(ranked.map((m) => m.person.userId)).toEqual(['dev', 'ishaan', 'aarav', 'zed']);
    expect(ranked[0]?.reason).toBe('motion');
    expect(ranked[2]?.reason).toBeNull();
  });

  it('breaks ties by name', () => {
    const tie = rankPeople(
      [person({ userId: 'b', name: 'Bea' }), person({ userId: 'a', name: 'Ada' })],
      {
        need: 'code',
        hours: 3,
        selfId: undefined,
        college: null,
      },
    );
    expect(tie.map((m) => m.person.name)).toEqual(['Ada', 'Bea']);
  });
});

describe('people text', () => {
  it('explains a match from real skills', () => {
    const dev = toPerson(people[1]!);
    expect(whyYouTwo({ person: dev, reason: 'figma' })).toBe('Dev can help with figma.');
    expect(whyYouTwo({ person: dev, reason: null })).toBe('Dev can help with motion.');
    expect(whyYouTwo({ person: toPerson(people[4]!), reason: null })).toBe(
      'Zed is on your campus.',
    );
  });

  it('prefills the hello note from the sentence', () => {
    expect(helloNote('Dev Patel', 'design', 3, 'Washr')).toBe(
      "Hi Dev, I'm working on Washr and need someone who designs. About 3 hours a week. Want to have a look?",
    );
    expect(helloNote('Dev', 'code', 5, null)).toContain('on an idea');
  });

  it('reads a profile bio', () => {
    expect(inTheirWords(undefined)).toEqual({ about: '', lookingFor: [] });
  });
});

describe('campus map', () => {
  it('places people by what they do, not where they are', () => {
    expect(buildingFor({ skills: ['React'] })).toBe('lab');
    expect(buildingFor({ skills: ['Arduino'] })).toBe('lab');
    expect(buildingFor({ skills: ['UI'] })).toBe('canteen');
    expect(buildingFor({ skills: ['brand design'] })).toBe('canteen');
    expect(buildingFor({ skills: ['writing'] })).toBe('library');
    expect(buildingFor({ skills: ['pitching'] })).toBe('hostel');
    expect(buildingFor({ skills: [] })).toBe('hostel');
  });

  it('groups everyone into the four buildings', () => {
    const groups = groupByBuilding(people);
    expect(Object.keys(groups)).toEqual(['hostel', 'library', 'canteen', 'lab']);
    expect(groups.canteen.map((p) => p.userId)).toEqual(['me', 'dev', 'ishaan']);
    expect(groups.lab.map((p) => p.userId)).toEqual(['aarav']);
    expect(groups.hostel.map((p) => p.userId)).toEqual(['zed']);
  });
});

describe('need matching', () => {
  it('matches whole-word starts, so hardware skills are not read as design', () => {
    const [hw] = rankPeople([person({ userId: 'h', name: 'Hari', skills: ['arduino'] })], {
      need: 'design',
      hours: 3,
      selfId: undefined,
      college: null,
    });
    expect(hw?.reason).toBeNull();
    const [ui] = rankPeople([person({ userId: 'u', name: 'Uma', skills: ['UI design'] })], {
      need: 'design',
      hours: 3,
      selfId: undefined,
      college: null,
    });
    expect(ui?.reason).toBe('UI design');
    const [w] = rankPeople([person({ userId: 'w', name: 'Wes', skills: ['Writing'] })], {
      need: 'write',
      hours: 3,
      selfId: undefined,
      college: null,
    });
    expect(w?.reason).toBe('Writing');
  });
});
