import { readFields, splitList, writeFields } from './text-fields';

export const AVAILABILITY = ['Open to join', 'Looking for co-founder', 'Just exploring'] as const;
export type Availability = (typeof AVAILABILITY)[number];

/** What a person shows in the one-line headline other students see in search results. */
export interface HeadlineParts {
  branch: string;
  year: string;
  hours: number | null;
  availability: Availability | null;
}

const SEPARATOR = ' · ';
const HOURS = /^(\d{1,2}) h a week$/i;
const YEAR = /^(.+) year$/i;

/**
 * Composes the public headline, e.g. `CSE · 2nd year · 3 h a week · Open to join`.
 * Hidden fields (privacy settings) are left out, so they really are not shared.
 */
export function composeHeadline(
  parts: HeadlineParts,
  privacy: { hideYear: boolean; hideBranch: boolean } = { hideYear: false, hideBranch: false },
): string | null {
  const out: string[] = [];
  const branch = parts.branch.trim();
  const year = parts.year.trim().replace(/\s*year$/i, '');
  if (branch && !privacy.hideBranch) out.push(branch.replaceAll(SEPARATOR.trim(), '-'));
  if (year && !privacy.hideYear) out.push(`${year} year`);
  if (parts.hours !== null && parts.hours > 0) out.push(`${parts.hours} h a week`);
  if (parts.availability) out.push(parts.availability);
  const text = out.join(SEPARATOR);
  return text ? text.slice(0, 120) : null;
}

export function parseHeadline(headline: string | null | undefined): HeadlineParts {
  const result: HeadlineParts = { branch: '', year: '', hours: null, availability: null };
  if (!headline) return result;
  const rest: string[] = [];
  for (const raw of headline.split('·')) {
    const part = raw.trim();
    if (!part) continue;
    const hours = HOURS.exec(part);
    const year = YEAR.exec(part);
    const availability = AVAILABILITY.find((a) => a.toLowerCase() === part.toLowerCase());
    if (hours?.[1]) result.hours = Number(hours[1]);
    else if (availability) result.availability = availability;
    else if (year?.[1] && !result.year) result.year = year[1];
    else rest.push(part);
  }
  result.branch = rest.join(', ');
  return result;
}

const BIO_KEYS = ['Looking for'] as const;

export function composeBio(about: string, lookingFor: string[]): string | null {
  const text = writeFields(about, { 'Looking for': lookingFor.join(', ') }, BIO_KEYS);
  return text ? text.slice(0, 2000) : null;
}

export function parseBio(bio: string | null | undefined): { about: string; lookingFor: string[] } {
  const { body, fields } = readFields(bio, BIO_KEYS);
  return { about: body, lookingFor: splitList(fields['Looking for']) };
}

/** "cse, Galotias University" — the academic line under a name. */
export function academicLine(
  parts: Pick<HeadlineParts, 'branch' | 'year'>,
  college?: string | null,
) {
  const year = parts.year ? `${parts.year} year` : '';
  return [parts.branch, year, college ?? ''].filter(Boolean).join(', ');
}

export function hoursLabel(hours: number | null, style: 'short' | 'long' = 'short'): string | null {
  if (hours === null || hours <= 0) return null;
  if (style === 'long') return `${hours} ${hours === 1 ? 'hour' : 'hours'} a week`;
  return `${hours} h a week`;
}
