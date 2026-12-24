import { describe, expect, it } from 'vitest';
import { firstName, hashString, initials, lookFor, monogram, propForSkills } from '~/lib/character';
import { cx } from '~/lib/cx';
import { greeting, isValidTimeZone, longDay, shortDate, timeZoneFromCookie } from '~/lib/dates';

describe('characters', () => {
  it('gives each id the same look every time (SSR and hydration agree)', () => {
    expect(hashString('abc')).toBe(hashString('abc'));
    expect(lookFor('user-1')).toEqual(lookFor('user-1'));
    expect(lookFor('user-1')).toHaveProperty('shape');
  });

  it('picks a prop from skills', () => {
    expect(propForSkills(['Figma'], 'none')).toBe('sketchpad');
    expect(propForSkills(['arduino'], 'none')).toBe('circuit');
    expect(propForSkills(['video editing'], 'none')).toBe('camera');
    expect(propForSkills(['blog'], 'none')).toBe('notebook');
    expect(propForSkills(['sales'], 'none')).toBe('megaphone');
    expect(propForSkills(['qa'], 'none')).toBe('clipboard');
    expect(propForSkills(['python'], 'none')).toBe('laptop');
    expect(propForSkills(['juggling'], 'bulb')).toBe('bulb');
  });

  it('builds initials, monograms and first names', () => {
    expect(initials('Meera Iyer')).toBe('MI');
    expect(initials('Dev')).toBe('DE');
    expect(initials('  ')).toBe('?');
    expect(monogram('Notes bot')).toBe('Nb');
    expect(monogram('Washr')).toBe('Wa');
    expect(firstName(' Aarav Menon ')).toBe('Aarav');
  });

  it('joins class names', () => {
    expect(cx('a', false, null, undefined, 'b')).toBe('a b');
  });
});

describe('dates', () => {
  const at = new Date('2026-12-23T03:30:00Z');

  it('validates time zones and reads the zone cookie', () => {
    expect(isValidTimeZone('Asia/Kolkata')).toBe(true);
    expect(isValidTimeZone('Mars/Base')).toBe(false);
    expect(isValidTimeZone(null)).toBe(false);
    expect(timeZoneFromCookie('a=1; begin_tz=Asia%2FKolkata')).toBe('Asia/Kolkata');
    expect(timeZoneFromCookie('begin_tz=nope')).toBe('UTC');
    expect(timeZoneFromCookie(null)).toBe('UTC');
  });

  it('greets by the hour in the viewer zone', () => {
    expect(greeting(at, 'UTC')).toBe('Good evening');
    expect(greeting(at, 'Asia/Kolkata')).toBe('Good morning');
    expect(greeting(new Date('2026-12-23T14:00:00Z'), 'UTC')).toBe('Good afternoon');
    expect(greeting(new Date('2026-12-23T19:00:00Z'), 'UTC')).toBe('Good evening');
  });

  it('formats days the same on server and client', () => {
    expect(longDay(at, 'UTC')).toBe('Wednesday 23 December');
    expect(shortDate('2026-12-20T23:59:00Z')).toBe('20 Dec');
  });
});
