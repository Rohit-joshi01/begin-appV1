import { DEFAULT_PROFILE_BANNER, PROFILE_BANNERS, type ProfileBanner } from '@begin/validators';

export { DEFAULT_PROFILE_BANNER, PROFILE_BANNERS, type ProfileBanner };

/** Names shown in the banner picker, in PROFILE_BANNERS order. */
export const BANNER_LABELS: Record<ProfileBanner, string> = {
  coral: 'Coral',
  marigold: 'Marigold',
  fern: 'Fern',
  lagoon: 'Lagoon',
  sky: 'Sky',
  iris: 'Iris',
  rose: 'Rose',
  slate: 'Slate',
};

export function isBanner(value: unknown): value is ProfileBanner {
  return typeof value === 'string' && (PROFILE_BANNERS as readonly string[]).includes(value);
}

/** Anything unknown (an older API, a missing field) falls back to the default banner. */
export function bannerOrDefault(value: unknown): ProfileBanner {
  return isBanner(value) ? value : DEFAULT_PROFILE_BANNER;
}

/** The banner's gradient, from the `--<name>-start/main/end` tokens in tokens.css. */
export function bannerBackground(banner: ProfileBanner): string {
  return `linear-gradient(135deg, var(--${banner}-start) 0%, var(--${banner}-main) 50%, var(--${banner}-end) 100%)`;
}
