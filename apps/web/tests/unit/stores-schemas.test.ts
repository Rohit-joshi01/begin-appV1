import { describe, expect, it } from 'vitest';
import { logInSchema, signUpSchema } from '~/features/auth/schemas';
import {
  completeness,
  draftFromProfile,
  EMPTY_DRAFT,
  normaliseUrl,
  usernameFrom,
  type ProfileDraft,
} from '~/features/profile/api';
import { missingRequired, validateDraft } from '~/features/profile/schema';
import { ventureDraftSchema } from '~/features/ventures/schema';
import { describeAuthError } from '~/lib/auth-client';
import { bannerBackground, bannerOrDefault, PROFILE_BANNERS } from '~/lib/banners';
import { fieldErrors } from '~/lib/validation';
import { createPeopleStore } from '~/stores/people';
import { createUiStore } from '~/stores/ui';
import type { Profile } from '~/types/api';

describe('ui store', () => {
  it('opens and closes panels and dialogs', () => {
    const s = createUiStore();
    s.getState().openPerson('u1');
    s.getState().openSayHello({ userId: 'u1', name: 'Dev', note: 'Hi' });
    s.getState().openPostAsk({ title: 'Logo', ventureId: 'v1' });
    s.getState().setMobileSearchOpen(true);
    expect(s.getState()).toMatchObject({
      personPanelId: 'u1',
      sayHello: { userId: 'u1' },
      postAsk: { title: 'Logo', ventureId: 'v1' },
      mobileSearchOpen: true,
    });
    s.getState().openPostAsk();
    expect(s.getState().postAsk).toEqual({ title: '', ventureId: undefined });
    s.getState().closePerson();
    s.getState().closeSayHello();
    s.getState().closePostAsk();
    expect(s.getState()).toMatchObject({ personPanelId: null, sayHello: null, postAsk: null });
  });

  it('keeps at most three toasts and dismisses by id', () => {
    const s = createUiStore();
    const ids = ['a', 'b', 'c', 'd'].map((m) => s.getState().toast(m));
    expect(s.getState().toasts.map((t) => t.message)).toEqual(['b', 'c', 'd']);
    s.getState().dismissToast(ids[2]!);
    expect(s.getState().toasts.map((t) => t.message)).toEqual(['b', 'd']);
    s.getState().toast('oops', 'error');
    expect(s.getState().toasts.at(-1)?.tone).toBe('error');
  });

  it('never shares state between two trees (SSR safety)', () => {
    const a = createUiStore();
    const b = createUiStore();
    a.getState().openPerson('u1');
    expect(b.getState().personPanelId).toBeNull();
  });
});

describe('people store', () => {
  it('holds the sentence and view', () => {
    const s = createPeopleStore();
    s.getState().setNeed('code');
    s.getState().setForVenture('v1');
    s.getState().setHours(8);
    s.getState().setView('map');
    s.getState().setBuilding('lab');
    expect(s.getState()).toMatchObject({
      need: 'code',
      forVenture: 'v1',
      hours: 8,
      view: 'map',
      building: 'lab',
    });
  });
});

describe('auth schemas', () => {
  it('validates sign up and log in', () => {
    expect(
      fieldErrors(signUpSchema, { name: ' ', email: 'bad', password: 'short' }).errors,
    ).toEqual({
      name: 'Tell us your name',
      email: 'Enter a valid email address',
      password: 'Use at least 8 characters',
    });
    expect(
      fieldErrors(signUpSchema, { name: 'Meera', email: ' MEERA@X.COM ', password: 'long-enough' })
        .data,
    ).toEqual({
      name: 'Meera',
      email: 'meera@x.com',
      password: 'long-enough',
    });
    expect(fieldErrors(logInSchema, { email: 'a@b.co', password: '' }).errors).toEqual({
      password: 'Enter your password',
    });
  });

  it('turns Better Auth errors into sentences', () => {
    expect(describeAuthError({ code: 'USER_ALREADY_EXISTS' })).toMatch(/already exists/);
    expect(describeAuthError({ code: 'INVALID_EMAIL_OR_PASSWORD' })).toMatch(/do not match/);
    expect(describeAuthError({ code: 'PASSWORD_TOO_SHORT' })).toMatch(/at least 8/);
    expect(describeAuthError({ code: 'PASSWORD_TOO_LONG' })).toMatch(/at most 128/);
    expect(describeAuthError({ code: 'INVALID_EMAIL' })).toMatch(/valid email/);
    expect(describeAuthError({ code: 'PROVIDER_NOT_FOUND' })).toMatch(/not set up/);
    expect(describeAuthError({ status: 429 })).toMatch(/Too many/);
    expect(describeAuthError({ message: 'Custom' })).toBe('Custom');
    expect(describeAuthError({})).toBe('Something went wrong. Try again.');
  });
});

describe('profile helpers', () => {
  it('normalises links to https', () => {
    expect(normaliseUrl(' github.com/me ')).toBe('https://github.com/me');
    expect(normaliseUrl('http://x.dev')).toBe('https://x.dev');
    expect(normaliseUrl('https://x.dev')).toBe('https://x.dev');
    expect(normaliseUrl('  ')).toBe('');
  });

  it('builds valid usernames', () => {
    expect(usernameFrom('Anshul Tripathi')).toBe('anshul_tripathi');
    expect(usernameFrom('José Ñ')).toBe('jose_n');
    expect(usernameFrom('Al')).toBe('al_begin');
    expect(usernameFrom('!!!')).toBe('student');
    expect(usernameFrom('a'.repeat(40), '_1234')).toHaveLength(30);
  });

  it('validates the editor like the API does', () => {
    const ok: ProfileDraft = {
      ...EMPTY_DRAFT,
      name: 'Meera',
      links: { ...EMPTY_DRAFT.links, github: 'github.com/meera' },
    };
    expect(validateDraft(ok)).toEqual({});
    const bad = validateDraft({
      ...ok,
      name: '',
      hours: 99,
      about: 'x'.repeat(281),
      links: { ...ok.links, x: 'not a link' },
    });
    expect(Object.keys(bad).sort()).toEqual(['about', 'hours', 'links.x', 'name']);
  });

  it('asks for every required field only when finishing a page', () => {
    const named: ProfileDraft = { ...EMPTY_DRAFT, name: 'Meera' };
    expect(validateDraft(named)).toEqual({});
    expect(Object.keys(validateDraft(named, { required: true })).sort()).toEqual([
      'about',
      'branch',
      'college',
      'skills',
      'year',
    ]);
    expect(missingRequired({ ...named, name: ' ' })).toEqual([
      'Full name',
      'College',
      'Year',
      'Branch',
      'Bio',
      'Skills',
    ]);
    const full: ProfileDraft = {
      ...named,
      college: 'Galgotias University',
      year: '2nd',
      branch: 'CSE',
      about: 'Building a laundry app.',
      skills: ['figma'],
    };
    // Weekly hours and everything else stay optional.
    expect(validateDraft(full, { required: true })).toEqual({});
    expect(missingRequired(full)).toEqual([]);
  });

  it('scores how complete a page is', () => {
    expect(completeness(EMPTY_DRAFT)).toMatchObject({ percent: 0 });
    const full: ProfileDraft = {
      ...EMPTY_DRAFT,
      name: 'M',
      college: 'G',
      branch: 'CSE',
      about: 'a',
      skills: ['x'],
      lookingFor: ['y'],
      hours: 3,
      availability: 'Open to join',
      madeLink: 'x.dev',
      links: { ...EMPTY_DRAFT.links, github: 'g.com/m' },
    };
    expect(completeness(full)).toEqual({ percent: 100, next: [] });
  });

  it('builds the editor from the stored profile and device-only extras', () => {
    const local = { year: '3rd', branch: 'ECE', hideYear: true, hideBranch: false };
    expect(draftFromProfile({ name: 'Meera' }, null, local)).toMatchObject({
      name: 'Meera',
      year: '3rd',
      branch: 'ECE',
      hideYear: true,
    });
    const profile = {
      name: '',
      headline: 'Design · 6 h a week · Open to join',
      bio: 'Tools.\n\nLooking for: co-founder',
      location: 'Galotias',
      isPublic: false,
      skills: [{ id: 's', name: 'figma' }],
      interests: [{ id: 'i', name: 'film' }],
      socialLinks: [
        { id: 'l', platform: 'github', url: 'https://github.com/m' },
        { id: 'o', platform: 'other', url: 'https://made.dev' },
      ],
    } as unknown as Profile;
    expect(draftFromProfile({ name: 'Meera' }, profile, local)).toMatchObject({
      name: 'Meera',
      college: 'Galotias',
      year: '3rd',
      branch: 'Design',
      hours: 6,
      about: 'Tools.',
      lookingFor: ['co-founder'],
      skills: ['figma'],
      interests: ['film'],
      availability: 'Open to join',
      madeLink: 'https://made.dev',
      links: { github: 'https://github.com/m', linkedin: '' },
      isPublic: false,
    });
  });
});

describe('venture schema', () => {
  it('keeps the problem and the idea to 400 characters each', () => {
    const draft = { name: 'Washr', oneLine: 'Slots', topics: [], stageIndex: 0 };
    const fits = (problem: number, idea: number) =>
      ventureDraftSchema.safeParse({
        ...draft,
        problem: 'x'.repeat(problem),
        idea: 'x'.repeat(idea),
      }).success;
    expect(fits(400, 400)).toBe(true);
    expect(fits(401, 0)).toBe(false);
    expect(fits(0, 401)).toBe(false);
  });

  it('needs a name and a line', () => {
    const r = ventureDraftSchema.safeParse({
      name: ' ',
      oneLine: '',
      problem: '',
      idea: '',
      topics: [],
      stageIndex: 0,
    });
    expect(r.success).toBe(false);
    expect(
      ventureDraftSchema.safeParse({
        name: 'Washr',
        oneLine: 'Slots',
        problem: '',
        idea: '',
        topics: [],
        stageIndex: 3,
      }).success,
    ).toBe(true);
  });
});

describe('profile banners', () => {
  it('offers the eight preset gradients and starts every page on coral', () => {
    expect(PROFILE_BANNERS).toEqual([
      'coral',
      'marigold',
      'fern',
      'lagoon',
      'sky',
      'iris',
      'rose',
      'slate',
    ]);
    expect(EMPTY_DRAFT.banner).toBe('coral');
  });

  it('reads the banner from the profile, falling back to coral for anything unknown', () => {
    const local = { year: '', branch: '', hideYear: false, hideBranch: false };
    const base = { name: 'M', skills: [], interests: [], socialLinks: [], isPublic: true };
    const withBanner = (banner: unknown) => ({ ...base, banner }) as unknown as Profile;
    expect(draftFromProfile({ name: 'M' }, withBanner('rose'), local).banner).toBe('rose');
    expect(draftFromProfile({ name: 'M' }, withBanner('neon'), local).banner).toBe('coral');
    expect(draftFromProfile({ name: 'M' }, withBanner(undefined), local).banner).toBe('coral');
    expect(bannerOrDefault(null)).toBe('coral');
  });

  it('paints each banner from its start, main and end tokens', () => {
    expect(bannerBackground('lagoon')).toBe(
      'linear-gradient(135deg, var(--lagoon-start) 0%, var(--lagoon-main) 50%, var(--lagoon-end) 100%)',
    );
  });
});
