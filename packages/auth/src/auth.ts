import { schema, type Database } from '@begin/db';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';

export interface OAuthCredentials {
  clientId: string;
  clientSecret: string;
}

export interface AuthOptions {
  db: Database;
  /** At least 32 random characters. Comes from the BETTER_AUTH_SECRET secret binding. */
  secret: string;
  /** Public base URL of the API, e.g. https://api.begin.example. */
  baseURL: string;
  /** Browser origins allowed to call auth endpoints with credentials. */
  trustedOrigins: string[];
  google?: OAuthCredentials | undefined;
  github?: OAuthCredentials | undefined;
}

export const AUTH_BASE_PATH = '/api/auth';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

/**
 * Builds a Better Auth instance for one request. Configuration comes from the Worker's
 * env bindings, so instances must not be cached across requests or environments.
 *
 * OAuth providers are registered only when both their client id and secret are present.
 */
export function createAuth(options: AuthOptions) {
  const useSecureCookies = options.baseURL.startsWith('https://');

  return betterAuth({
    appName: 'Begin',
    baseURL: options.baseURL,
    basePath: AUTH_BASE_PATH,
    secret: options.secret,
    trustedOrigins: options.trustedOrigins,
    database: drizzleAdapter(options.db, {
      provider: 'sqlite',
      schema: {
        user: schema.user,
        session: schema.session,
        account: schema.account,
        verification: schema.verification,
      },
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      autoSignIn: true,
    },
    socialProviders: {
      ...(options.google && {
        google: {
          clientId: options.google.clientId,
          clientSecret: options.google.clientSecret,
        },
      }),
      ...(options.github && {
        github: {
          clientId: options.github.clientId,
          clientSecret: options.github.clientSecret,
        },
      }),
    },
    session: {
      expiresIn: SESSION_MAX_AGE_SECONDS,
      updateAge: 60 * 60 * 24,
    },
    // Rate limiting is enforced at the edge with the Workers Rate Limiting binding;
    // Better Auth's in-memory limiter would not be shared across isolates.
    rateLimit: { enabled: false },
    telemetry: { enabled: false },
    advanced: {
      useSecureCookies,
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: 'lax',
        secure: useSecureCookies,
        path: '/',
      },
      database: {
        generateId: () => crypto.randomUUID(),
      },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;
export type AuthSession = Auth['$Infer']['Session'];
export type AuthUser = AuthSession['user'];
