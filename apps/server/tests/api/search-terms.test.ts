import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestHarness, type TestHarness, type TestUser } from '../helpers/app';
import { createProject, createWorkspace } from '../helpers/fixtures';

let h: TestHarness;
let viewer: TestUser;

async function person(name: string, username: string, skills: string[], isPublic = true) {
  const u = await h.signUp({ name });
  const send = (path: string, body: object) =>
    h.json(`/api/v1/profiles/me${path}`, { method: 'POST', cookie: u.cookie, body });
  await send('', { username, isPublic, headline: 'Physics · 2nd year · 3 h a week' });
  for (const s of skills) await send('/skills', { name: s });
  await send('/interests', { name: 'climate' });
  return u;
}
const terms = async (by = viewer) => {
  const res = await h.json('/api/v1/search/terms', { cookie: by.cookie });
  expect(res.status).toBe(200);
  return res.body.data as { people: string[]; ventures: string[] };
};

beforeAll(async () => {
  h = await createTestHarness();
  viewer = await person('Viewer Self', 'viewer', ['juggling']);
});
afterAll(() => {
  h.cleanup();
});

describe('search terms', () => {
  it('needs a session', async () => {
    expect((await h.request('/api/v1/search/terms')).status).toBe(401);
  });

  it('lists names, skills, interests and fields of study, most common first', async () => {
    await person('Meera Iyer', 'meera', ['Figma', 'brand design']);
    await person('Aarav Menon', 'aarav', ['figma']);
    await person('Dev Patel', 'dev', ['figma']);
    const { people } = await terms();
    expect(people.slice(0, 3).sort()).toEqual(['Physics', 'climate', 'figma']);
    expect(people.slice(3).sort()).toEqual([
      'Aarav Menon',
      'Dev Patel',
      'Meera Iyer',
      'brand design',
    ]);
  });

  it('leaves out hidden people, blocked people and yourself', async () => {
    await person('Hidden Person', 'hidden', ['lockpicking'], false);
    const blocker = await person('Blocker Name', 'blocker', ['fencing']);
    await h.json('/api/v1/blocks', {
      method: 'POST',
      cookie: blocker.cookie,
      body: { userId: viewer.id },
    });
    const text = (await terms()).people.join();
    expect(text).not.toMatch(/Hidden|lockpicking|Blocker|fencing|Viewer|juggling/);
  });

  it('lists names and topics of public ventures only', async () => {
    const owner = await person('Owner Person', 'owner', []);
    const ws = await createWorkspace(h, owner, 'Team');
    await createProject(h, owner, ws, {
      name: 'Washr',
      visibility: 'public',
      description: 'Laundry slots.\n\nTopics: hostel life, IoT',
    });
    await createProject(h, owner, ws, { name: 'Secret', description: 'Topics: hush' });
    expect((await terms()).ventures.sort()).toEqual(['IoT', 'Washr', 'hostel life']);
  });
});
