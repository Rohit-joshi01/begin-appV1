import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fetchComments, fetchThreads, sendComment } from '~/features/messages/api';
import { fetchPeople, fetchPerson, rankPeople } from '~/features/people/api';
import {
  draftFromProfile,
  EMPTY_DRAFT,
  fetchMe,
  fetchMyProfile,
  saveProfile,
  type ProfileDraft,
} from '~/features/profile/api';
import {
  acceptInvitation,
  declineInvitation,
  fetchNotifications,
  fetchReceivedInvitations,
  fetchSentRequests,
  markAllRead,
  revokeRequest,
} from '~/features/requests/api';
import {
  addToPage,
  canContribute,
  closeAsk,
  createAsk,
  createVenture,
  fetchVentures,
  helpWithAsk,
  inviteToVenture,
  openAsks,
  setStage,
  type Venture,
} from '~/features/ventures/api';
import type { ApiClient } from '~/lib/api';
import { ApiError } from '~/lib/api-error';
import { startBackend, type Backend } from './support/backend';

let backend: Backend;
let meera: { id: string; api: ApiClient };
let dev: { id: string; api: ApiClient };

beforeAll(async () => {
  backend = await startBackend();
  const a = await backend.user('Meera Iyer');
  const b = await backend.user('Dev Patel');
  meera = { id: a.user.id, api: a.api };
  dev = { id: b.user.id, api: b.api };
});

afterAll(() => {
  backend.cleanup();
});

const draft = (over: Partial<ProfileDraft>): ProfileDraft => ({ ...EMPTY_DRAFT, ...over });
const LOCAL = { year: '', branch: '', hideYear: false, hideBranch: false };

describe('profile', () => {
  it('has no profile before onboarding', async () => {
    expect(await fetchMyProfile(meera.api)).toBeNull();
    expect((await fetchMe(meera.api)).name).toBe('Meera Iyer');
  });

  it('creates the page with every field, then saves only changes', async () => {
    const first = draft({
      name: 'Meera I',
      college: 'Galotias University',
      branch: 'Design',
      year: '3rd',
      hours: 6,
      about: 'Small tools for hostel life.',
      skills: ['figma', 'UX research'],
      interests: ['hostel life'],
      lookingFor: ['co-founder'],
      availability: 'Open to join',
      madeLink: 'made.dev/meera',
      links: { ...EMPTY_DRAFT.links, github: 'github.com/meera' },
    });
    const profile = await saveProfile(meera.api, first, {
      user: { name: 'Meera Iyer' },
      profile: null,
    });
    expect(profile.headline).toBe('Design · 3rd year · 6 h a week · Open to join');
    expect(profile.bio).toBe('Small tools for hostel life.\n\nLooking for: co-founder');
    expect(profile.location).toBe('Galotias University');
    expect(profile.skills.map((s) => s.name).sort()).toEqual(['figma', 'ux research']);
    expect(profile.socialLinks.map((l) => [l.platform, l.url]).sort()).toEqual([
      ['github', 'https://github.com/meera'],
      ['other', 'https://made.dev/meera'],
    ]);
    expect((await fetchMe(meera.api)).name).toBe('Meera I');

    const second = await saveProfile(
      meera.api,
      {
        ...first,
        skills: ['figma', 'motion'],
        links: { ...first.links, github: '' },
        hideYear: true,
      },
      { user: { name: 'Meera I' }, profile },
    );
    expect(second.headline).toBe('Design · 6 h a week · Open to join');
    expect(second.skills.map((s) => s.name).sort()).toEqual(['figma', 'motion']);
    expect(second.socialLinks.map((l) => l.platform)).toEqual(['other']);
  });

  it('saves the chosen banner, reads it back, and shows it to other people', async () => {
    const { api, user } = await backend.user('Banner Person');
    const created = await saveProfile(api, draft({ name: 'Banner Person', banner: 'iris' }), {
      user: { name: 'Banner Person' },
      profile: null,
    });
    expect(created.banner).toBe('iris');
    expect(draftFromProfile(user, created, LOCAL).banner).toBe('iris');

    const changed = await saveProfile(
      api,
      { ...draftFromProfile(user, created, LOCAL), banner: 'fern' },
      { user: { name: 'Banner Person' }, profile: created },
    );
    expect(changed.banner).toBe('fern');
    expect((await fetchPerson(dev.api, user.id)).banner).toBe('fern');
  });

  it('gives a page made without a choice the default banner', async () => {
    const { api } = await backend.user('Default Banner');
    const saved = await saveProfile(
      api,
      { ...EMPTY_DRAFT, name: 'Default Banner' },
      { user: { name: 'Default Banner' }, profile: null },
    );
    expect(saved.banner).toBe('coral');
  });

  it('picks another username when the first is taken', async () => {
    const { api } = await backend.user('Meera Clone');
    const saved = await saveProfile(api, draft({ name: 'Meera I' }), {
      user: { name: 'Meera Clone' },
      profile: null,
    });
    expect(saved.username).toMatch(/^meera_i_\d{4}$/);
  });

  it('shows the API validation error instead of saving', async () => {
    const { api } = await backend.user('Bad Link');
    await expect(
      saveProfile(api, draft({ name: 'Bad Link', madeLink: 'not a link' }), {
        user: { name: 'Bad Link' },
        profile: null,
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });
});

describe('people', () => {
  it('lists public people and opens one', async () => {
    await saveProfile(
      dev.api,
      draft({
        name: 'Dev Patel',
        skills: ['motion', 'figma'],
        hours: 3,
        availability: 'Open to join',
      }),
      {
        user: { name: 'Dev Patel' },
        profile: null,
      },
    );
    const { items, meta } = await fetchPeople(meera.api);
    expect(meta.total).toBeGreaterThanOrEqual(2);
    const ranked = rankPeople(items, { need: 'design', hours: 3, selfId: meera.id, college: null });
    expect(ranked[0]?.person.name).toBe('Dev Patel');
    expect((await fetchPerson(meera.api, dev.id)).skills.map((s) => s.name)).toContain('motion');
    // The API's free-text search covers name, username and headline (skills are exact filters).
    expect((await fetchPeople(meera.api, 'patel')).items.map((p) => p.userId)).toEqual([dev.id]);
  });

  it('requires a session', async () => {
    await expect(fetchPeople(backend.anonymous())).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });
});

describe('a venture from start to conversation', () => {
  let venture: Venture;
  let askId: string;

  it('creates the workspace, page and four stages', async () => {
    const id = await createVenture(meera.api, {
      name: 'Washr',
      oneLine: 'Laundry slots for hostels',
      problem: 'Queues at the machines.',
      idea: 'Book a slot from your room.',
      topics: ['hostel', 'tools'],
      stageIndex: 1,
    });
    const ventures = await fetchVentures(meera.api);
    venture = ventures.find((v) => v.id === id)!;
    expect(venture).toMatchObject({
      name: 'Washr',
      role: 'owner',
      stageIndex: 1,
      text: {
        oneLine: 'Laundry slots for hostels',
        problem: 'Queues at the machines.',
        idea: 'Book a slot from your room.',
        topics: ['hostel', 'tools'],
      },
    });
    expect(venture.milestones.map((m) => [m.title, m.status])).toEqual(
      expect.arrayContaining([
        ['Idea', 'completed'],
        ['Building MVP', 'open'],
        ['Launched', 'open'],
        ['Has users', 'open'],
      ]),
    );
  });

  it('moves the venture between stages', async () => {
    await setStage(meera.api, venture, 3);
    venture = (await fetchVentures(meera.api)).find((v) => v.id === venture.id)!;
    expect(venture.stageIndex).toBe(3);
    await setStage(meera.api, venture, 2);
    venture = (await fetchVentures(meera.api)).find((v) => v.id === venture.id)!;
    expect(venture.stageIndex).toBe(2);
  });

  it('posts an ask with its details', async () => {
    askId = await createAsk(meera.api, venture, {
      title: 'Design the booking screen',
      description: 'Two screens in Figma.',
      skills: ['figma'],
      hours: 4,
      role: 'teammate',
      gets: 'Credit on the launch post',
    });
    venture = (await fetchVentures(meera.api)).find((v) => v.id === venture.id)!;
    expect(openAsks([venture])[0]).toMatchObject({
      id: askId,
      title: 'Design the booking screen',
      details: {
        description: 'Two screens in Figma.',
        skills: ['figma'],
        hours: 4,
        role: 'teammate',
        gets: 'Credit on the launch post',
      },
    });
  });

  it('invites by email; the invitee sees the request and accepts it', async () => {
    const id = await inviteToVenture(meera.api, venture.id, 'dev.patel@example.com');
    const sent = await fetchSentRequests(meera.api, [venture]);
    expect(sent).toMatchObject([{ email: 'dev.patel@example.com', ventureName: 'Washr' }]);

    expect(await fetchReceivedInvitations(dev.api)).toMatchObject([
      { id, workspaceName: 'Washr', invitedBy: { userId: meera.id, name: 'Meera I' } },
    ]);
    await expect(acceptInvitation(meera.api, id)).rejects.toBeInstanceOf(ApiError);
    expect(await acceptInvitation(dev.api, id)).toMatchObject({ workspaceId: venture.id });
    expect(await fetchReceivedInvitations(dev.api)).toEqual([]);
    const news = await fetchNotifications(dev.api);
    expect(news.find((n) => n.type === 'workspace_invitation')?.readAt).toBeTruthy();
  });

  it('a member must be added to the page before helping', async () => {
    const devView = (await fetchVentures(dev.api)).find((v) => v.id === venture.id)!;
    expect(devView.role).toBe('member');
    expect(canContribute(devView, dev.id)).toBe(false);
    await expect(helpWithAsk(dev.api, askId, dev.id)).rejects.toMatchObject({ code: 'FORBIDDEN' });

    await addToPage(meera.api, venture, dev.id);
    const after = (await fetchVentures(dev.api)).find((v) => v.id === venture.id)!;
    expect(canContribute(after, dev.id)).toBe(true);
    await helpWithAsk(dev.api, askId, dev.id);
    const ask = openAsks(await fetchVentures(meera.api)).find((a) => a.id === askId)!;
    expect(ask.assignees.map((a) => a.userId)).toEqual([dev.id]);
  });

  it('talks about the ask in its thread', async () => {
    await sendComment(dev.api, askId, '  Happy to help with this.  ');
    await sendComment(meera.api, askId, 'Great, thank you!');
    const comments = await fetchComments(meera.api, askId);
    expect(comments.map((c) => c.body)).toEqual(['Happy to help with this.', 'Great, thank you!']);

    const ventures = await fetchVentures(dev.api);
    const threads = await fetchThreads(
      dev.api,
      openAsks(ventures),
      await fetchNotifications(dev.api),
    );
    expect(threads[0]).toMatchObject({ count: 2, last: { body: 'Great, thank you!' } });
    expect(threads[0]?.unread).toBe(1);
    await markAllRead(dev.api);
    const read = await fetchThreads(dev.api, openAsks(ventures), await fetchNotifications(dev.api));
    expect(read[0]?.unread).toBe(0);
  });

  it('closes the ask', async () => {
    await closeAsk(meera.api, askId);
    expect(openAsks(await fetchVentures(meera.api))).toEqual([]);
  });

  it('declines an invitation, and withdraws one', async () => {
    const { user, api } = await backend.user('Later Person');
    await declineInvitation(api, await inviteToVenture(meera.api, venture.id, user.email));
    expect(await fetchSentRequests(meera.api, [venture])).toEqual([]);
    await inviteToVenture(meera.api, venture.id, user.email);
    const [pending] = await fetchSentRequests(meera.api, [venture]);
    await revokeRequest(meera.api, pending!);
    const left = await fetchSentRequests(meera.api, [venture]);
    expect(left.find((i) => i.id === pending!.id && i.status === 'pending')).toBeUndefined();
  });

  it('does not list sent requests for ventures the user only belongs to', async () => {
    const devView = (await fetchVentures(dev.api)).find((v) => v.id === venture.id)!;
    expect(await fetchSentRequests(dev.api, [devView])).toEqual([]);
  });
});
