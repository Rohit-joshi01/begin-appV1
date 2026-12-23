import { describe, expect, it } from 'vitest';
import { generateToken, sha256Hex } from '../../src/lib/crypto';
import { toDate } from '../../src/lib/dates';
import { buildPageMeta, pageOffset } from '../../src/lib/pagination';
import { randomSuffix, slugify } from '../../src/lib/slug';
import { escapeLike } from '../../src/lib/sql';
import { computeProgress } from '../../src/modules/milestones/milestones.service';
import { canSeeProfile } from '../../src/modules/profiles/profiles.service';
import { completedAtFor } from '../../src/modules/tasks/tasks.service';

describe('slugify', () => {
  it('normalises names', () => {
    expect(slugify('My Startup!')).toBe('my-startup');
    expect(slugify('  Café  Déjà Vu ')).toBe('cafe-deja-vu');
    expect(slugify('a--b__c')).toBe('a-b-c');
  });

  it('truncates without leaving a trailing hyphen', () => {
    const slug = slugify('word '.repeat(30), 20);
    expect(slug.length).toBeLessThanOrEqual(20);
    expect(slug.endsWith('-')).toBe(false);
  });

  it('pads names that are too short or have no usable characters', () => {
    expect(slugify('X')).toMatch(/^x-[a-z0-9]{6}$/);
    expect(slugify('!!!')).toMatch(/^workspace-[a-z0-9]{6}$/);
  });

  it('randomSuffix uses the slug alphabet', () => {
    expect(randomSuffix(12)).toMatch(/^[a-z0-9]{12}$/);
  });
});

describe('crypto', () => {
  it('generates url-safe unique tokens', () => {
    const a = generateToken();
    const b = generateToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(a).not.toBe(b);
  });

  it('hashes deterministically with SHA-256', async () => {
    expect(await sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});

describe('pagination', () => {
  it('computes offsets and meta', () => {
    expect(pageOffset(1, 20)).toBe(0);
    expect(pageOffset(3, 10)).toBe(20);
    expect(buildPageMeta(2, 10, 25)).toEqual({ page: 2, pageSize: 10, total: 25, totalPages: 3 });
    expect(buildPageMeta(1, 10, 0)).toEqual({ page: 1, pageSize: 10, total: 0, totalPages: 0 });
  });
});

describe('escapeLike', () => {
  it('escapes wildcard characters and backslashes', () => {
    expect(escapeLike('100%_done\\')).toBe('100\\%\\_done\\\\');
    expect(escapeLike('plain')).toBe('plain');
  });
});

describe('toDate', () => {
  it('distinguishes omitted, cleared and set values', () => {
    expect(toDate(undefined)).toBeUndefined();
    expect(toDate(null)).toBeNull();
    expect(toDate('2027-01-01T00:00:00Z')?.toISOString()).toBe('2027-01-01T00:00:00.000Z');
  });
});

describe('computeProgress', () => {
  it('ignores cancelled tasks and counts done tasks', () => {
    expect(computeProgress([])).toEqual({ totalTasks: 0, completedTasks: 0, percentComplete: 0 });
    expect(computeProgress(['done', 'todo', 'cancelled'])).toEqual({
      totalTasks: 2,
      completedTasks: 1,
      percentComplete: 50,
    });
    expect(computeProgress(['done', 'done', 'in_progress']).percentComplete).toBe(67);
    expect(computeProgress(['cancelled']).percentComplete).toBe(0);
  });
});

describe('completedAtFor', () => {
  const now = new Date('2027-01-01T00:00:00Z');
  const earlier = new Date('2026-12-01T00:00:00Z');
  it('sets completion time when a task becomes done', () => {
    expect(completedAtFor('done', null, now)).toBe(now);
    expect(completedAtFor('done', { status: 'todo', completedAt: null }, now)).toBe(now);
  });
  it('keeps the original time when a done task stays done', () => {
    expect(completedAtFor('done', { status: 'done', completedAt: earlier }, now)).toBe(earlier);
  });
  it('clears completion when a task leaves done', () => {
    expect(completedAtFor('in_progress', { status: 'done', completedAt: earlier }, now)).toBeNull();
  });
});

describe('canSeeProfile', () => {
  it('shows public profiles to anyone and private profiles to their owner only', () => {
    expect(canSeeProfile({ userId: 'a', isPublic: true }, 'b')).toBe(true);
    expect(canSeeProfile({ userId: 'a', isPublic: false }, 'b')).toBe(false);
    expect(canSeeProfile({ userId: 'a', isPublic: false }, 'a')).toBe(true);
  });
});
