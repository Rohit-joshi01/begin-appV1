import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestHarness, type TestHarness, type TestUser } from '../helpers/app';

let h: TestHarness;
let alice: TestUser;
let bob: TestUser;

beforeAll(async () => {
  h = await createTestHarness();
  alice = await h.signUp({ name: 'Alice' });
  bob = await h.signUp({ name: 'Bob' });
});
afterAll(() => {
  h.cleanup();
});

const post = (u: TestUser, path: string, body: unknown) =>
  h.json(`/api/v1/profiles/me${path}`, { method: 'POST', cookie: u.cookie, body });

describe('own profile', () => {
  it('returns 404 before a profile exists', async () => {
    const res = await h.json('/api/v1/profiles/me', { cookie: alice.cookie });
    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe('Profile not found');
  });

  it('creates a profile with a normalised username', async () => {
    const { status, body } = await post(alice, '', {
      username: 'Alice_Builds',
      headline: 'Founder',
      location: 'Berlin',
    });
    expect(status).toBe(201);
    expect(body.data).toMatchObject({
      userId: alice.id,
      username: 'alice_builds',
      name: 'Alice',
      headline: 'Founder',
      isPublic: true,
      banner: 'coral',
      socialLinks: [],
      skills: [],
      interests: [],
    });
  });

  it('rejects a second profile, a taken username and reserved usernames', async () => {
    expect((await post(alice, '', { username: 'another' })).status).toBe(409);
    expect((await post(bob, '', { username: 'alice_builds' })).status).toBe(409);
    const reserved = await post(bob, '', { username: 'me' });
    expect(reserved.status).toBe(400);
    expect((await post(bob, '', { username: 'has space' })).status).toBe(400);
  });

  it('updates profile fields', async () => {
    const { status, body } = await h.json('/api/v1/profiles/me', {
      method: 'PATCH',
      cookie: alice.cookie,
      body: { bio: 'Building things', headline: null },
    });
    expect(status).toBe(200);
    expect(body.data).toMatchObject({ bio: 'Building things', headline: null });
  });

  it('changes the banner to a preset, shows it to others, and rejects anything else', async () => {
    const patch = (body: unknown) =>
      h.json('/api/v1/profiles/me', { method: 'PATCH', cookie: alice.cookie, body });
    const changed = await patch({ banner: 'lagoon' });
    expect(changed.status).toBe(200);
    expect(changed.body.data.banner).toBe('lagoon');
    const asBob = await h.json('/api/v1/profiles/alice_builds', { cookie: bob.cookie });
    expect(asBob.body.data.banner).toBe('lagoon');

    // Only the preset names: no other colours, no image URLs, no clearing it.
    for (const banner of ['neon', 'Coral', 'https://example.com/me.png', '#ff0000', null, '']) {
      expect((await patch({ banner })).status).toBe(400);
    }
    expect((await h.json('/api/v1/profiles/me', { cookie: alice.cookie })).body.data.banner).toBe(
      'lagoon',
    );
  });

  it('returns 404 when updating a profile that does not exist', async () => {
    const u = await h.signUp();
    const res = await h.json('/api/v1/profiles/me', {
      method: 'PATCH',
      cookie: u.cookie,
      body: { bio: 'x' },
    });
    expect(res.status).toBe(404);
  });
});

describe('social links, skills and interests', () => {
  it('adds and removes social links, one per platform', async () => {
    const link = await post(alice, '/social-links', {
      platform: 'github',
      url: 'https://github.com/alice',
    });
    expect(link.status).toBe(201);
    expect(
      (await post(alice, '/social-links', { platform: 'github', url: 'https://github.com/a2' }))
        .status,
    ).toBe(409);
    expect(
      (await post(alice, '/social-links', { platform: 'github', url: 'ftp://x' })).status,
    ).toBe(400);

    // Bob cannot delete Alice's link.
    const asBob = await h.json(`/api/v1/profiles/me/social-links/${link.body.data.id}`, {
      method: 'DELETE',
      cookie: bob.cookie,
    });
    expect(asBob.status).toBe(404);
    const asAlice = await h.json(`/api/v1/profiles/me/social-links/${link.body.data.id}`, {
      method: 'DELETE',
      cookie: alice.cookie,
    });
    expect(asAlice.status).toBe(200);
  });

  it('normalises skills to lower case and rejects duplicates', async () => {
    const skill = await post(alice, '/skills', { name: ' TypeScript ' });
    expect(skill.body.data.name).toBe('typescript');
    expect((await post(alice, '/skills', { name: 'typescript' })).status).toBe(409);
    expect((await post(alice, '/skills', { name: '' })).status).toBe(400);

    const asBob = await h.json(`/api/v1/profiles/me/skills/${skill.body.data.id}`, {
      method: 'DELETE',
      cookie: bob.cookie,
    });
    expect(asBob.status).toBe(404);
    expect(
      (
        await h.json(`/api/v1/profiles/me/skills/${skill.body.data.id}`, {
          method: 'DELETE',
          cookie: alice.cookie,
        })
      ).status,
    ).toBe(200);
  });

  it('adds and removes interests', async () => {
    const interest = await post(alice, '/interests', { name: 'Climate' });
    expect(interest.status).toBe(201);
    const profile = await h.json('/api/v1/profiles/me', { cookie: alice.cookie });
    expect(profile.body.data.interests).toEqual([{ id: interest.body.data.id, name: 'climate' }]);
    const del = await h.json(`/api/v1/profiles/me/interests/${interest.body.data.id}`, {
      method: 'DELETE',
      cookie: alice.cookie,
    });
    expect(del.status).toBe(200);
    const again = await h.json(`/api/v1/profiles/me/interests/${interest.body.data.id}`, {
      method: 'DELETE',
      cookie: alice.cookie,
    });
    expect(again.status).toBe(404);
  });
});

describe('public profiles', () => {
  it('shows public profiles by username and hides private ones from others', async () => {
    await post(bob, '', { username: 'bob_private', isPublic: false });
    expect((await h.json('/api/v1/profiles/alice_builds', { cookie: bob.cookie })).status).toBe(
      200,
    );
    expect((await h.json('/api/v1/profiles/bob_private', { cookie: alice.cookie })).status).toBe(
      404,
    );
    expect((await h.json('/api/v1/profiles/bob_private', { cookie: bob.cookie })).status).toBe(200);
    expect((await h.json('/api/v1/profiles/nobody_here', { cookie: bob.cookie })).status).toBe(404);
  });
});
