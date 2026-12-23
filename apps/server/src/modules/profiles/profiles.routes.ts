import { createRoute } from '@hono/zod-openapi';
import {
  createRouter,
  deletedSchema,
  envelope,
  errorResponses,
  jsonBody,
  jsonResponse,
} from '../../lib/openapi';
import * as controller from './profiles.controller';
import {
  CreateProfileBodySchema,
  InterestParamsSchema,
  LinkParamsSchema,
  ProfileSchema,
  SkillParamsSchema,
  SocialLinkBodySchema,
  SocialLinkSchema,
  TagBodySchema,
  TagSchema,
  UpdateProfileBodySchema,
  UsernameParamsSchema,
} from './profiles.schema';

const tags = ['Profiles'];

export const getMyProfileRoute = createRoute({
  method: 'get',
  path: '/profiles/me',
  tags,
  summary: "Get the caller's profile",
  responses: {
    200: jsonResponse(envelope(ProfileSchema), 'Profile'),
    ...errorResponses(404),
  },
});

export const createProfileRoute = createRoute({
  method: 'post',
  path: '/profiles/me',
  tags,
  summary: "Create the caller's profile",
  request: jsonBody(CreateProfileBodySchema),
  responses: {
    201: jsonResponse(envelope(ProfileSchema), 'Created profile'),
    ...errorResponses(409),
  },
});

export const updateProfileRoute = createRoute({
  method: 'patch',
  path: '/profiles/me',
  tags,
  summary: "Update the caller's profile",
  request: jsonBody(UpdateProfileBodySchema),
  responses: {
    200: jsonResponse(envelope(ProfileSchema), 'Updated profile'),
    ...errorResponses(404, 409),
  },
});

export const addSocialLinkRoute = createRoute({
  method: 'post',
  path: '/profiles/me/social-links',
  tags,
  summary: 'Add a social link (one per platform)',
  request: jsonBody(SocialLinkBodySchema),
  responses: {
    201: jsonResponse(envelope(SocialLinkSchema), 'Created link'),
    ...errorResponses(409),
  },
});

export const removeSocialLinkRoute = createRoute({
  method: 'delete',
  path: '/profiles/me/social-links/{linkId}',
  tags,
  summary: 'Remove a social link',
  request: { params: LinkParamsSchema },
  responses: {
    200: jsonResponse(envelope(deletedSchema), 'Removed'),
    ...errorResponses(404),
  },
});

export const addSkillRoute = createRoute({
  method: 'post',
  path: '/profiles/me/skills',
  tags,
  summary: 'Add a skill',
  request: jsonBody(TagBodySchema),
  responses: {
    201: jsonResponse(envelope(TagSchema), 'Added skill'),
    ...errorResponses(409),
  },
});

export const removeSkillRoute = createRoute({
  method: 'delete',
  path: '/profiles/me/skills/{skillId}',
  tags,
  summary: 'Remove a skill',
  request: { params: SkillParamsSchema },
  responses: {
    200: jsonResponse(envelope(deletedSchema), 'Removed'),
    ...errorResponses(404),
  },
});

export const addInterestRoute = createRoute({
  method: 'post',
  path: '/profiles/me/interests',
  tags,
  summary: 'Add an interest',
  request: jsonBody(TagBodySchema),
  responses: {
    201: jsonResponse(envelope(TagSchema), 'Added interest'),
    ...errorResponses(409),
  },
});

export const removeInterestRoute = createRoute({
  method: 'delete',
  path: '/profiles/me/interests/{interestId}',
  tags,
  summary: 'Remove an interest',
  request: { params: InterestParamsSchema },
  responses: {
    200: jsonResponse(envelope(deletedSchema), 'Removed'),
    ...errorResponses(404),
  },
});

export const getProfileByUsernameRoute = createRoute({
  method: 'get',
  path: '/profiles/{username}',
  tags,
  summary: 'Get a public profile by username',
  request: { params: UsernameParamsSchema },
  responses: {
    200: jsonResponse(envelope(ProfileSchema), 'Profile'),
    ...errorResponses(404),
  },
});

/** `/profiles/me` routes are registered before `/profiles/{username}` so they take priority. */
export const profilesRouter = createRouter()
  .openapi(getMyProfileRoute, controller.getMine)
  .openapi(createProfileRoute, controller.create)
  .openapi(updateProfileRoute, controller.update)
  .openapi(addSocialLinkRoute, controller.addSocialLink)
  .openapi(removeSocialLinkRoute, controller.removeSocialLink)
  .openapi(addSkillRoute, controller.addSkill)
  .openapi(removeSkillRoute, controller.removeSkill)
  .openapi(addInterestRoute, controller.addInterest)
  .openapi(removeInterestRoute, controller.removeInterest)
  .openapi(getProfileByUsernameRoute, controller.getByUsername);
