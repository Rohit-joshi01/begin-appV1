import { OpenAPIHono } from '@hono/zod-openapi';
import { cors } from 'hono/cors';
import { defineMiddleware } from 'hono/handler';
import { requestId } from 'hono/request-id';
import { secureHeaders } from 'hono/secure-headers';
import type { AppEnv } from './lib/context';
import { contextMiddleware, type DatabaseFactory } from './middleware/context';
import { errorHandler, notFoundHandler } from './middleware/error-handler';
import { requireAuth, sessionMiddleware } from './middleware/session';
import { authRouter } from './routes/auth';
import { membershipsRouter } from './modules/memberships';
import { milestonesRouter } from './modules/milestones';
import { notificationsRouter } from './modules/notifications';
import { peopleRouter } from './modules/people';
import { profilesRouter } from './modules/profiles';
import { projectsRouter } from './modules/projects';
import { tasksRouter } from './modules/tasks';
import { usersRouter } from './modules/users';
import { workspacesRouter } from './modules/workspaces';
import { healthRouter } from './routes/health';

export const API_PREFIX = '/api/v1';
const PUBLIC_API_PATHS = [`${API_PREFIX}/health`, `${API_PREFIX}/openapi.json`];

export interface CreateAppOptions {
  /** Overrides how the database client is created (used by tests for an isolated database). */
  createDatabase?: DatabaseFactory;
}

export function createApp(options: CreateAppOptions = {}) {
  const app = new OpenAPIHono<AppEnv>();

  app.use('*', requestId());
  app.use('*', secureHeaders());
  app.use('/api/*', contextMiddleware(options.createDatabase));
  // CORS origins come from env bindings, so the middleware is built per request.
  app.use(
    '/api/*',
    defineMiddleware<AppEnv>((c, next) =>
      cors({
        origin: c.var.config.corsOrigins,
        credentials: true,
        allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowHeaders: ['Content-Type', 'Authorization'],
        maxAge: 600,
      })(c, next),
    ),
  );

  app.route('/api/auth', authRouter);

  app.use(`${API_PREFIX}/*`, sessionMiddleware);
  app.use(`${API_PREFIX}/*`, requireAuth(PUBLIC_API_PATHS));

  const routes = app
    .route(API_PREFIX, healthRouter)
    .route(API_PREFIX, usersRouter)
    .route(API_PREFIX, profilesRouter)
    .route(API_PREFIX, peopleRouter)
    .route(API_PREFIX, workspacesRouter)
    .route(API_PREFIX, membershipsRouter)
    .route(API_PREFIX, projectsRouter)
    .route(API_PREFIX, tasksRouter)
    .route(API_PREFIX, milestonesRouter)
    .route(API_PREFIX, notificationsRouter);

  app.doc31(`${API_PREFIX}/openapi.json`, {
    openapi: '3.1.0',
    info: {
      title: 'Begin API',
      version: '1.0.0',
      description:
        'REST API for Begin. Authenticate through Better Auth at /api/auth/* ' +
        '(session cookie); every /api/v1 route except health and this document requires a session.',
    },
    servers: [{ url: '/' }],
  });

  app.onError(errorHandler);
  app.notFound(notFoundHandler);

  return routes;
}

export type AppType = ReturnType<typeof createApp>;
