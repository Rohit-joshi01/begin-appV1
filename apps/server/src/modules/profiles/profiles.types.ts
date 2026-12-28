import type { ProfileBanner, SocialPlatform } from '@begin/validators';

export interface ProfileTag {
  id: string;
  name: string;
}

export interface ProfileView {
  userId: string;
  username: string;
  name: string;
  image: string | null;
  headline: string | null;
  bio: string | null;
  location: string | null;
  isPublic: boolean;
  /** False when they turned intro requests off. */
  allowsIntros: boolean;
  banner: ProfileBanner;
  createdAt: Date;
  updatedAt: Date;
  socialLinks: { id: string; platform: SocialPlatform; url: string }[];
  skills: ProfileTag[];
  interests: ProfileTag[];
}
