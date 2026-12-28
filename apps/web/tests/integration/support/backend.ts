/**
 * The real Begin API (apps/server, unchanged) running in-process on an isolated libSQL file
 * database with the real migrations. Web data-layer code talks to it through a typed Hono RPC
 * client whose fetch calls `app.request`, so no port, network or shared data is involved.
 */
import { createApiClient } from '@begin/api';
import {
  createTestHarness,
  TEST_ORIGIN,
  type TestHarness,
  type TestUser,
} from '../../../../server/tests/helpers/app';
import type { EmailSender } from '../../../../server/src/lib/email';
import type { ApiClient } from '~/lib/api';

export interface Backend {
  harness: TestHarness;
  /** A signed-up user and an API client that carries their session cookie. */
  user: (name: string) => Promise<{ user: TestUser; api: ApiClient }>;
  anonymous: () => ApiClient;
  cleanup: () => void;
}

export async function startBackend(sendEmail?: EmailSender): Promise<Backend> {
  const harness = await createTestHarness(undefined, sendEmail);
  const clientFor = (cookie?: string): ApiClient => {
    const headers: Record<string, string> = { origin: TEST_ORIGIN };
    if (cookie) headers.cookie = cookie;
    return createApiClient('http://api.test', {
      headers,
      credentials: 'omit',
      fetch: ((input: RequestInfo | URL, init?: RequestInit) =>
        harness.app.request(
          input instanceof URL ? input.href : input,
          init,
          harness.env,
        )) as typeof fetch,
    });
  };
  return {
    harness,
    user: async (name) => {
      const user = await harness.signUp({
        name,
        email: `${name.toLowerCase().replace(/\W+/g, '.')}@example.com`,
      });
      return { user, api: clientFor(user.cookie) };
    },
    anonymous: () => clientFor(),
    cleanup: harness.cleanup,
  };
}
