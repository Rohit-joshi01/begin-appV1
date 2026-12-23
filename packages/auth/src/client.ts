import { createAuthClient } from 'better-auth/client';

/**
 * Framework-agnostic Better Auth client for the future web app.
 * `baseURL` is the API origin (the client appends /api/auth).
 */
export function createBeginAuthClient(baseURL: string) {
  return createAuthClient({ baseURL, basePath: '/api/auth' });
}

export type BeginAuthClient = ReturnType<typeof createBeginAuthClient>;
