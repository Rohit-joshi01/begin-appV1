import type { RouteHandler } from '@hono/zod-openapi';
import { currentUser, type AppEnv } from '../../lib/context';
import { deleted, ok, paged } from '../../lib/openapi';
import type {
  addProjectMemberRoute,
  createCategoryRoute,
  createProjectRoute,
  deleteCategoryRoute,
  deleteProjectRoute,
  getProjectRoute,
  listCategoriesRoute,
  listProjectMembersRoute,
  listProjectsRoute,
  removeProjectMemberRoute,
  updateProjectMemberRoute,
  updateProjectRoute,
} from './projects.routes';
import * as service from './projects.service';

export const create: RouteHandler<typeof createProjectRoute, AppEnv> = async (c) => {
  const { workspaceId } = c.req.valid('param');
  const p = await service.createProject(
    c.var.db,
    currentUser(c).id,
    workspaceId,
    c.req.valid('json'),
  );
  return c.json(ok(p), 201);
};

export const list: RouteHandler<typeof listProjectsRoute, AppEnv> = async (c) => {
  const { workspaceId } = c.req.valid('param');
  const page = await service.listProjects(
    c.var.db,
    currentUser(c).id,
    workspaceId,
    c.req.valid('query'),
  );
  return c.json(paged(page), 200);
};

export const get: RouteHandler<typeof getProjectRoute, AppEnv> = async (c) => {
  const { projectId } = c.req.valid('param');
  return c.json(ok(await service.getProject(c.var.db, currentUser(c).id, projectId)), 200);
};

export const update: RouteHandler<typeof updateProjectRoute, AppEnv> = async (c) => {
  const { projectId } = c.req.valid('param');
  const p = await service.updateProject(
    c.var.db,
    currentUser(c).id,
    projectId,
    c.req.valid('json'),
  );
  return c.json(ok(p), 200);
};

export const remove: RouteHandler<typeof deleteProjectRoute, AppEnv> = async (c) => {
  await service.deleteProject(c.var.db, currentUser(c).id, c.req.valid('param').projectId);
  return c.json(deleted(), 200);
};

export const listMembers: RouteHandler<typeof listProjectMembersRoute, AppEnv> = async (c) => {
  const { projectId } = c.req.valid('param');
  return c.json(ok(await service.listProjectMembers(c.var.db, currentUser(c).id, projectId)), 200);
};

export const addMember: RouteHandler<typeof addProjectMemberRoute, AppEnv> = async (c) => {
  const { projectId } = c.req.valid('param');
  const m = await service.addProjectMember(
    c.var.db,
    currentUser(c).id,
    projectId,
    c.req.valid('json'),
  );
  return c.json(ok(m), 201);
};

export const updateMember: RouteHandler<typeof updateProjectMemberRoute, AppEnv> = async (c) => {
  const { projectId, userId } = c.req.valid('param');
  const m = await service.updateProjectMember(
    c.var.db,
    currentUser(c).id,
    projectId,
    userId,
    c.req.valid('json').role,
  );
  return c.json(ok(m), 200);
};

export const removeMember: RouteHandler<typeof removeProjectMemberRoute, AppEnv> = async (c) => {
  const { projectId, userId } = c.req.valid('param');
  await service.removeProjectMember(c.var.db, currentUser(c).id, projectId, userId);
  return c.json(deleted(), 200);
};

export const listCategories: RouteHandler<typeof listCategoriesRoute, AppEnv> = async (c) => {
  const { workspaceId } = c.req.valid('param');
  return c.json(ok(await service.listCategories(c.var.db, currentUser(c).id, workspaceId)), 200);
};

export const createCategory: RouteHandler<typeof createCategoryRoute, AppEnv> = async (c) => {
  const { workspaceId } = c.req.valid('param');
  const cat = await service.createCategory(
    c.var.db,
    currentUser(c).id,
    workspaceId,
    c.req.valid('json'),
  );
  return c.json(ok(cat), 201);
};

export const deleteCategory: RouteHandler<typeof deleteCategoryRoute, AppEnv> = async (c) => {
  const { workspaceId, categoryId } = c.req.valid('param');
  await service.deleteCategory(c.var.db, currentUser(c).id, workspaceId, categoryId);
  return c.json(deleted(), 200);
};
