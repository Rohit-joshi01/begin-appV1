import { z } from '@hono/zod-openapi';
import {
  createProfileSchema,
  PROFILE_BANNERS,
  SOCIAL_PLATFORMS,
  socialLinkSchema,
  tagSchema,
  updateProfileSchema,
  usernameSchema,
} from '@begin/validators';
import { uuidParam } from '../../lib/openapi';

export const SocialLinkSchema = z
  .object({ id: z.string(), platform: z.enum(SOCIAL_PLATFORMS), url: z.string() })
  .openapi('SocialLink');

export const TagSchema = z.object({ id: z.string(), name: z.string() }).openapi('ProfileTag');

export const ProfileSchema = z
  .object({
    userId: z.string(),
    username: z.string(),
    name: z.string(),
    image: z.string().nullable(),
    headline: z.string().nullable(),
    bio: z.string().nullable(),
    location: z.string().nullable(),
    isPublic: z.boolean(),
    allowsIntros: z.boolean(),
    banner: z.enum(PROFILE_BANNERS),
    createdAt: z.string(),
    updatedAt: z.string(),
    socialLinks: z.array(SocialLinkSchema),
    skills: z.array(TagSchema),
    interests: z.array(TagSchema),
  })
  .openapi('Profile');

export const CreateProfileBodySchema = createProfileSchema.openapi('CreateProfileBody');
export const UpdateProfileBodySchema = updateProfileSchema.openapi('UpdateProfileBody');
export const SocialLinkBodySchema = socialLinkSchema.openapi('SocialLinkBody');
export const TagBodySchema = tagSchema.openapi('TagBody');

export const UsernameParamsSchema = z.object({
  username: usernameSchema.openapi({ param: { name: 'username', in: 'path' } }),
});
export const LinkParamsSchema = z.object({ linkId: uuidParam('linkId') });
export const SkillParamsSchema = z.object({ skillId: uuidParam('skillId') });
export const InterestParamsSchema = z.object({ interestId: uuidParam('interestId') });
