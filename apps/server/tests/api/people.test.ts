import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestHarness, type TestHarness, type TestUser } from '../helpers/app';

let h: TestHarness;
let viewer: TestUser;
const people: Record<string, TestUser> = {};

async function makePerson(
  name: string,
  username: string,
  opts: { skills?: string[]; interests?: string[]; isPublic?: boolean; headline?: string },
) {
  const u = await h.signUp({ name });
  await h.json('/api/v1/profiles/me', {
    method: 'POST',
    cookie: u.cookie,
    body: { username, isPublic: opts.isPublic ?? true, headline: opts.headline ?? null },
  });
  for (const s of opts.skills ?? []) {
    await h.json('/api/v1/profiles/me/skills', {
      method: 'POST',
      cookie: u.cookie,
      body: { name: s },
    });
  }
  for (const i of opts.interests ?? []) {
    await h.json('/api/v1/profiles/me/interests', {
      method: 'POST',
      cookie: u.cookie,
      body: { name: i },
    });
  }
  people[username] = u;
  return u;
}

beforeAll(async () => {
  h = await createTestHarness();
  viewer = await h.signUp();
  await makePerson('Ada Lovelace', 'ada', {
    skills: ['react', 'design'],
    interests: ['fintech'],
    headline: 'Product designer',
  });
  await makePerson('Grace Hopper', 'grace', { skills: ['react', 'go'], interests: ['climate'] });
  await makePerson('Linus', 'linus', { skills: ['c'], interests: ['fintech'] });
  await makePerson('Hidden Person', 'hidden', { skills: ['react'], isPublic: false });
});
afterAll(() => {
  h.cleanup();
});

const usernames = async (qs = '') => {
  const res = await h.json(`/api/v1/people${qs}`, { cookie: viewer.cookie });
  expect(res.status).toBe(200);
  return res.body.data.map((p: { username: string }) => p.username);
};

describe('people discovery', () => {
  it('lists public profiles only, sorted by name', async () => {
    expect(await usernames()).toEqual(['ada', 'grace', 'linus']);
  });

  it('filters by skills (all must match, case-insensitive)', async () => {
    expect(await usernames('?skills=react')).toEqual(['ada', 'grace']);
    expect(await usernames('?skills=REACT,design')).toEqual(['ada']);
  });

  it('filters by interests and combines with search', async () => {
    expect(await usernames('?interests=fintech')).toEqual(['ada', 'linus']);
    expect(await usernames('?interests=fintech&q=designer')).toEqual(['ada']);
    expect(await usernames('?q=hopper')).toEqual(['grace']);
  });

  it('searches skills, interests and bio too, forgiving typos, best match first', async () => {
    expect(await usernames('?q=loevlace')).toEqual(['ada']);
    expect(await usernames('?q=desgin')).toEqual(['ada']);
    expect(await usernames('?q=climte')).toEqual(['grace']);
    expect(await usernames('?q=grace%20raect')).toEqual(['grace']);
    expect(await usernames('?q=fintehc&skills=c')).toEqual(['linus']);
    expect(await usernames('?q=nobodyhere')).toEqual([]);
  });

  it('never finds hidden people, and pages through what it finds', async () => {
    expect(await usernames('?q=hidden')).toEqual([]);
    expect(await usernames('?q=hiden%20persn')).toEqual([]);
    const page = (n: number) =>
      h.json(`/api/v1/people?q=raect&pageSize=1&page=${n}`, { cookie: viewer.cookie });
    const [first, second, third] = await Promise.all([page(1), page(2), page(3)]);
    expect(first.body.meta).toEqual({ page: 1, pageSize: 1, total: 2, totalPages: 2 });
    expect(first.body.data[0]).toMatchObject({ username: 'ada', skills: ['design', 'react'] });
    expect(second.body.data[0].username).toBe('grace');
    expect(third.body.data).toEqual([]);
  });

  it('paginates and includes skills and interests in summaries', async () => {
    const res = await h.json('/api/v1/people?pageSize=1&page=2', { cookie: viewer.cookie });
    expect(res.body.meta).toEqual({ page: 2, pageSize: 1, total: 3, totalPages: 3 });
    expect(res.body.data[0]).toMatchObject({
      username: 'grace',
      skills: ['go', 'react'],
      interests: ['climate'],
    });
  });

  it('rejects malformed filter lists', async () => {
    const res = await h.json('/api/v1/people?skills=,,', { cookie: viewer.cookie });
    expect(res.status).toBe(400);
  });

  it('returns individual public profiles and hides private ones', async () => {
    const ada = await h.json(`/api/v1/people/${people.ada!.id}`, { cookie: viewer.cookie });
    expect(ada.status).toBe(200);
    expect(ada.body.data.skills.map((s: { name: string }) => s.name)).toEqual(['design', 'react']);
    const hidden = await h.json(`/api/v1/people/${people.hidden!.id}`, { cookie: viewer.cookie });
    expect(hidden.status).toBe(404);
  });

  it('requires authentication', async () => {
    expect((await h.json('/api/v1/people')).status).toBe(401);
  });
});
