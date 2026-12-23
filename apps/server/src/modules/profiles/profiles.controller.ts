import type { RouteHandler } from '@hono/zod-openapi';
import { currentUser, type AppEnv } from '../../lib/context';
import { deleted, ok } from '../../lib/openapi';
import type {
  addInterestRoute,
  addSkillRoute,
  addSocialLinkRoute,
  createProfileRoute,
  getMyProfileRoute,
  getProfileByUsernameRoute,
  removeInterestRoute,
  removeSkillRoute,
  removeSocialLinkRoute,
  updateProfileRoute,
} from './profiles.routes';
import * as service from './profiles.service';

export const getMine: RouteHandler<typeof getMyProfileRoute, AppEnv> = async (c) =>
  c.json(ok(await service.getMyProfile(c.var.db, currentUser(c).id)), 200);

export const create: RouteHandler<typeof createProfileRoute, AppEnv> = async (c) => {
  const p = await service.createProfile(c.var.db, currentUser(c).id, c.req.valid('json'));
  return c.json(ok(p), 201);
};

export const update: RouteHandler<typeof updateProfileRoute, AppEnv> = async (c) => {
  const p = await service.updateProfile(c.var.db, currentUser(c).id, c.req.valid('json'));
  return c.json(ok(p), 200);
};

export const getByUsername: RouteHandler<typeof getProfileByUsernameRoute, AppEnv> = async (c) => {
  const { username } = c.req.valid('param');
  return c.json(ok(await service.getProfileByUsername(c.var.db, currentUser(c).id, username)), 200);
};

export const addSocialLink: RouteHandler<typeof addSocialLinkRoute, AppEnv> = async (c) => {
  const link = await service.addSocialLink(c.var.db, currentUser(c).id, c.req.valid('json'));
  return c.json(ok(link), 201);
};

export const removeSocialLink: RouteHandler<typeof removeSocialLinkRoute, AppEnv> = async (c) => {
  await service.removeSocialLink(c.var.db, currentUser(c).id, c.req.valid('param').linkId);
  return c.json(deleted(), 200);
};

export const addSkill: RouteHandler<typeof addSkillRoute, AppEnv> = async (c) => {
  const tag = await service.addTag(c.var.db, 'skill', currentUser(c).id, c.req.valid('json').name);
  return c.json(ok(tag), 201);
};

export const removeSkill: RouteHandler<typeof removeSkillRoute, AppEnv> = async (c) => {
  await service.removeTag(c.var.db, 'skill', currentUser(c).id, c.req.valid('param').skillId);
  return c.json(deleted(), 200);
};

export const addInterest: RouteHandler<typeof addInterestRoute, AppEnv> = async (c) => {
  const tag = await service.addTag(
    c.var.db,
    'interest',
    currentUser(c).id,
    c.req.valid('json').name,
  );
  return c.json(ok(tag), 201);
};

export const removeInterest: RouteHandler<typeof removeInterestRoute, AppEnv> = async (c) => {
  const { interestId } = c.req.valid('param');
  await service.removeTag(c.var.db, 'interest', currentUser(c).id, interestId);
  return c.json(deleted(), 200);
};
