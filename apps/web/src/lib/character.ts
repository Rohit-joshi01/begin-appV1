/** Character looks used across the product. Each person gets a stable look from their id. */
export const HAIRS = [
  'fringe',
  'bun',
  'ponytail',
  'bob',
  'curly',
  'beanie',
  'headband',
  'spiky',
] as const;
export const PROPS = [
  'laptop',
  'sketchpad',
  'clipboard',
  'notebook',
  'circuit',
  'megaphone',
  'camera',
  'bulb',
] as const;
export const MOUTHS = ['smile', 'open', 'o'] as const;

export type Hair = (typeof HAIRS)[number];
export type Prop = (typeof PROPS)[number] | 'none';
export type Mouth = (typeof MOUTHS)[number];

export interface CharacterLook {
  hair: Hair;
  prop: Prop;
  mouth: Mouth;
  /** `round` gives the softer, rounder body used for some characters. */
  shape: 'tall' | 'round';
}

/** FNV-1a; small, fast and stable across server and browser so SSR and hydration agree. */
export function hashString(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function pick<T>(list: readonly T[], n: number): T {
  return list[n % list.length] as T;
}

export function lookFor(seed: string): CharacterLook {
  const h = hashString(seed);
  return {
    hair: pick(HAIRS, h),
    prop: pick(PROPS, h >>> 3),
    mouth: pick(MOUTHS, h >>> 7),
    shape: (h >>> 11) % 3 === 0 ? 'round' : 'tall',
  };
}

/** Skills hint at a prop so a designer holds a sketchpad and a maker holds a circuit board. */
export function propForSkills(skills: readonly string[], fallback: Prop): Prop {
  const text = skills.join(' ').toLowerCase();
  if (/design|figma|\bui\b|\bux\b|brand|motion|illustrat/.test(text)) return 'sketchpad';
  if (/hardware|arduino|electronic|robot|iot|sensor/.test(text)) return 'circuit';
  if (/video|film|photo|camera|edit/.test(text)) return 'camera';
  if (/writ|content|copy|research|blog/.test(text)) return 'notebook';
  if (/market|growth|sales|outreach|pitch|community/.test(text)) return 'megaphone';
  if (/qa|test|product|manage|operation/.test(text)) return 'clipboard';
  if (/code|dev|react|python|node|typescript|engineer|data|ml|web/.test(text)) return 'laptop';
  return fallback;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? '';
  const second = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : (parts[0]?.[1] ?? '');
  return (first + second).toUpperCase() || '?';
}

/** Venture monogram, e.g. "Notes bot" → "Nb", as in the Today feed. */
export function monogram(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const a = parts[0]?.[0]?.toUpperCase() ?? '?';
  const b =
    parts.length > 1 ? (parts[1]?.[0]?.toLowerCase() ?? '') : (parts[0]?.[1]?.toLowerCase() ?? '');
  return a + b;
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}
