import { z } from 'zod';
import { requireAtLeastOneField } from './common';
import { PROFILE_BANNERS, SOCIAL_PLATFORMS } from './enums';

/** Usernames that would collide with routes or impersonate the platform. */
export const RESERVED_USERNAMES = ['me', 'admin', 'api', 'begin', 'root', 'support', 'system'];

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(30)
  .regex(/^[a-z0-9_]+$/, 'Use lowercase letters, numbers and underscores')
  .refine((v) => !RESERVED_USERNAMES.includes(v), 'This username is reserved');

const profileFields = {
  headline: z.string().trim().max(120).nullable().optional(),
  bio: z.string().trim().max(2000).nullable().optional(),
  location: z.string().trim().max(100).nullable().optional(),
  isPublic: z.boolean().optional(),
  banner: z.enum(PROFILE_BANNERS).optional(),
};

export const createProfileSchema = z.object({ username: usernameSchema, ...profileFields });
export type CreateProfileInput = z.infer<typeof createProfileSchema>;

export const updateProfileSchema = requireAtLeastOneField(
  z.object({ username: usernameSchema.optional(), ...profileFields }),
);
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const socialLinkSchema = z.object({
  platform: z.enum(SOCIAL_PLATFORMS),
  url: z.url({ protocol: /^https$/ }).max(2048),
});
export type SocialLinkInput = z.infer<typeof socialLinkSchema>;

/** Skills and interests are normalised to lower case. */
export const tagNameSchema = z.string().trim().toLowerCase().min(1).max(50);

export const tagSchema = z.object({ name: tagNameSchema });
export type TagInput = z.infer<typeof tagSchema>;
