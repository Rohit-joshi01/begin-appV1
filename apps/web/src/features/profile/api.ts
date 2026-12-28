import type { ApiClient } from '~/lib/api';
import { ApiError, unwrap } from '~/lib/api-error';
import { bannerOrDefault, DEFAULT_PROFILE_BANNER, type ProfileBanner } from '~/lib/banners';
import {
  composeBio,
  composeHeadline,
  parseBio,
  parseHeadline,
  type Availability,
} from '~/lib/profile-format';
import type { CurrentUser, Profile } from '~/types/api';

export async function fetchMe(api: ApiClient): Promise<CurrentUser> {
  return unwrap(api.api.v1.users.me.$get());
}

/** The caller's profile, or null before onboarding has created it. */
export async function fetchMyProfile(api: ApiClient): Promise<Profile | null> {
  try {
    return await unwrap(api.api.v1.profiles.me.$get());
  } catch (error) {
    if (error instanceof ApiError && error.isNotFound) return null;
    throw error;
  }
}

/** Everything the "Make your page" and "My page" editors collect. */
export interface ProfileDraft {
  name: string;
  college: string;
  year: string;
  branch: string;
  hours: number | null;
  about: string;
  skills: string[];
  interests: string[];
  lookingFor: string[];
  availability: Availability | null;
  madeLink: string;
  links: { linkedin: string; github: string; x: string; website: string };
  hideYear: boolean;
  hideBranch: boolean;
  isPublic: boolean;
  /** The preset gradient behind the character on their page. */
  banner: ProfileBanner;
}

export const EMPTY_DRAFT: ProfileDraft = {
  name: '',
  college: '',
  year: '',
  branch: '',
  hours: null,
  about: '',
  skills: [],
  interests: [],
  lookingFor: [],
  availability: null,
  madeLink: '',
  links: { linkedin: '', github: '', x: '', website: '' },
  hideYear: false,
  hideBranch: false,
  isPublic: true,
  banner: DEFAULT_PROFILE_BANNER,
};

type LinkKey = keyof ProfileDraft['links'];
type Platform = LinkKey | 'other';

/** Builds the editor state from what the API stores (plus details kept on this device). */
export function draftFromProfile(
  user: { name: string },
  profile: Profile | null,
  local: { year: string; branch: string; hideYear: boolean; hideBranch: boolean },
): ProfileDraft {
  if (!profile) return { ...EMPTY_DRAFT, name: user.name, ...pickLocal(local) };
  const head = parseHeadline(profile.headline);
  const bio = parseBio(profile.bio);
  const link = (platform: Platform) =>
    profile.socialLinks.find((l) => l.platform === platform)?.url ?? '';
  return {
    name: profile.name || user.name,
    college: profile.location ?? '',
    year: head.year || local.year,
    branch: head.branch || local.branch,
    hours: head.hours,
    about: bio.about,
    skills: profile.skills.map((s) => s.name),
    interests: profile.interests.map((s) => s.name),
    lookingFor: bio.lookingFor,
    availability: head.availability,
    madeLink: link('other'),
    links: {
      linkedin: link('linkedin'),
      github: link('github'),
      x: link('x'),
      website: link('website'),
    },
    hideYear: local.hideYear,
    hideBranch: local.hideBranch,
    isPublic: profile.isPublic,
    banner: bannerOrDefault(profile.banner),
  };
}

function pickLocal(local: {
  year: string;
  branch: string;
  hideYear: boolean;
  hideBranch: boolean;
}) {
  return {
    year: local.year,
    branch: local.branch,
    hideYear: local.hideYear,
    hideBranch: local.hideBranch,
  };
}

/** Turns "linkedin.com/in/me" into an https URL; the API accepts https links only. */
export function normaliseUrl(value: string): string {
  const v = value.trim();
  if (!v) return '';
  if (/^https:\/\//i.test(v)) return v;
  if (/^http:\/\//i.test(v)) return v.replace(/^http:/i, 'https:');
  return `https://${v}`;
}

/** "Anshul Tripathi" → "anshul_tripathi" (3–30 chars, lowercase, digits, underscores). */
export function usernameFrom(name: string, suffix = ''): string {
  const base =
    name
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 30 - suffix.length) || 'student';
  const padded = base.length < 3 ? `${base}_begin`.slice(0, 30 - suffix.length) : base;
  return `${padded}${suffix}`;
}

function profileFields(d: ProfileDraft) {
  return {
    headline: composeHeadline(
      { branch: d.branch, year: d.year, hours: d.hours, availability: d.availability },
      { hideYear: d.hideYear, hideBranch: d.hideBranch },
    ),
    bio: composeBio(d.about, d.lookingFor),
    location: d.college.trim() || null,
    isPublic: d.isPublic,
    banner: d.banner,
  };
}

async function createWithUniqueUsername(api: ApiClient, d: ProfileDraft): Promise<Profile> {
  const fields = profileFields(d);
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const suffix = attempt === 0 ? '' : `_${Math.floor(1000 + Math.random() * 9000)}`;
    try {
      return await unwrap(
        api.api.v1.profiles.me.$post({
          json: { username: usernameFrom(d.name, suffix), ...fields },
        }),
      );
    } catch (error) {
      const usernameTaken =
        error instanceof ApiError && error.isConflict && /username/i.test(error.message);
      if (!usernameTaken) throw error;
    }
  }
  throw new ApiError('CONFLICT', 'Could not find a free username. Try a different name.', 409);
}

function sameTags(a: readonly string[], b: readonly string[]) {
  return (
    a
      .map((x) => x.toLowerCase())
      .sort()
      .join('\n') ===
    b
      .map((x) => x.toLowerCase())
      .sort()
      .join('\n')
  );
}

/**
 * Saves the editor through the existing endpoints: the user's name, the profile row
 * (headline, bio, location, visibility), then skills, interests and links as separate
 * resources. Only differences are sent, so saving twice is a no-op.
 */
export async function saveProfile(
  api: ApiClient,
  draft: ProfileDraft,
  current: { user: { name: string }; profile: Profile | null },
): Promise<Profile> {
  const name = draft.name.trim();
  if (name && name !== current.user.name) {
    await unwrap(api.api.v1.users.me.$patch({ json: { name } }));
  }

  // A previous attempt may have created the profile before a later step failed.
  let profile = current.profile ?? (await fetchMyProfile(api));
  if (!profile) {
    profile = await createWithUniqueUsername(api, { ...draft, name });
  } else {
    profile = await unwrap(api.api.v1.profiles.me.$patch({ json: profileFields(draft) }));
  }

  await syncTags(
    profile.skills,
    draft.skills,
    (n) => unwrap(api.api.v1.profiles.me.skills.$post({ json: { name: n } })),
    (id) => unwrap(api.api.v1.profiles.me.skills[':skillId'].$delete({ param: { skillId: id } })),
  );
  await syncTags(
    profile.interests,
    draft.interests,
    (n) => unwrap(api.api.v1.profiles.me.interests.$post({ json: { name: n } })),
    (id) =>
      unwrap(
        api.api.v1.profiles.me.interests[':interestId'].$delete({ param: { interestId: id } }),
      ),
  );

  const wanted: [Platform, string][] = [
    ['linkedin', draft.links.linkedin],
    ['github', draft.links.github],
    ['x', draft.links.x],
    ['website', draft.links.website],
    ['other', draft.madeLink],
  ];
  for (const [platform, raw] of wanted) {
    const url = normaliseUrl(raw);
    const existing = profile.socialLinks.find((l) => l.platform === platform);
    if (existing && existing.url === url) continue;
    if (existing) {
      await unwrap(
        api.api.v1.profiles.me['social-links'][':linkId'].$delete({
          param: { linkId: existing.id },
        }),
      );
    }
    if (url) {
      await unwrap(api.api.v1.profiles.me['social-links'].$post({ json: { platform, url } }));
    }
  }

  const fresh = await fetchMyProfile(api);
  if (!fresh) throw new ApiError('RESOURCE_NOT_FOUND', 'Profile not found after saving', 404);
  return fresh;
}

async function syncTags(
  existing: { id: string; name: string }[],
  wanted: string[],
  add: (name: string) => Promise<unknown>,
  remove: (id: string) => Promise<unknown>,
) {
  if (
    sameTags(
      existing.map((t) => t.name),
      wanted,
    )
  )
    return;
  const want = new Set(wanted.map((w) => w.trim().toLowerCase()).filter(Boolean));
  for (const tag of existing) {
    if (!want.has(tag.name.toLowerCase())) await remove(tag.id);
  }
  const have = new Set(existing.map((t) => t.name.toLowerCase()));
  for (const name of want) {
    if (!have.has(name)) await add(name);
  }
}

/** Share of the page that is filled in, for the "Your page is taking shape" ring. */
export function completeness(d: ProfileDraft): { percent: number; next: string[] } {
  const checks: [boolean, string][] = [
    [Boolean(d.name.trim()), 'Add your name'],
    [Boolean(d.college.trim()), 'Add your college'],
    [Boolean(d.branch.trim() || d.year.trim()), 'Add your branch and year'],
    [Boolean(d.about.trim()), 'Write a short bio'],
    [d.skills.length > 0, 'Add a skill you can help with'],
    [d.lookingFor.length > 0, 'Say what you are looking for'],
    [d.hours !== null && d.hours > 0, 'Add the hours you can give each week'],
    [d.availability !== null, 'Pick your status'],
    [Boolean(d.madeLink.trim()), 'Add one piece of past work'],
    [Object.values(d.links).some((l) => l.trim()), 'Add a link to your work'],
  ];
  const done = checks.filter(([ok]) => ok).length;
  return {
    percent: Math.round((done / checks.length) * 100),
    next: checks.filter(([ok]) => !ok).map(([, label]) => label),
  };
}
