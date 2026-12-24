import type { BuildingKey } from '~/stores/people';
import type { Person } from './api';

export const BUILDING_INFO: Record<BuildingKey, { label: string; who: string }> = {
  hostel: { label: 'Hostel', who: 'everyone still finding their thing' },
  library: { label: 'Library', who: 'researchers and writers' },
  canteen: { label: 'Canteen', who: 'designers and filmmakers' },
  lab: { label: 'Lab', who: 'makers who code or build hardware' },
};

const RULES: [BuildingKey, RegExp][] = [
  [
    'lab',
    /code|dev|react|python|node|typescript|javascript|engineer|backend|frontend|web|app|hardware|arduino|electronic|iot|sensor|robot|qa|test|ml|data/,
  ],
  ['canteen', /design|figma|\bui\b|\bux\b|brand|motion|illustrat|video|film|photo|camera|edit/],
  ['library', /research|writ|content|copy|blog|survey|analysis/],
];

/**
 * Places people on the campus map "by what they do", as the design's caption describes:
 * makers at the lab, researchers and writers in the library, designers and filmmakers at the
 * canteen, everyone else at the hostel. It uses real skills, not where anyone physically is —
 * the API has no location data, so the map never claims who is in a building right now.
 */
export function buildingFor(person: Pick<Person, 'skills'>): BuildingKey {
  const text = person.skills.join(' ').toLowerCase();
  for (const [building, pattern] of RULES) {
    if (pattern.test(text)) return building;
  }
  return 'hostel';
}

export function groupByBuilding<T extends Pick<Person, 'skills'>>(
  people: readonly T[],
): Record<BuildingKey, T[]> {
  const groups: Record<BuildingKey, T[]> = { hostel: [], library: [], canteen: [], lab: [] };
  for (const p of people) groups[buildingFor(p)].push(p);
  return groups;
}
