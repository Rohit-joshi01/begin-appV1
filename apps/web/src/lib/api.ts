import { createApiClient, type ApiClient } from '@begin/api';

export type { ApiClient };

/**
 * Browser client. The web server proxies `/api/*` to the Begin API (see
 * `app/routes/api-proxy.ts`), so calls are same-origin and the session cookie is first-party.
 */
export function createBrowserApi(origin: string = window.location.origin): ApiClient {
  return createApiClient(origin, { credentials: 'same-origin' });
}

/**
 * Server-side client for loaders. It talks to the API directly and forwards only the caller's
 * cookie, so one request's session can never leak into another. In the Worker, `fetchApi` is
 * the service binding to the API Worker.
 */
export function createServerApi(
  apiUrl: string,
  request: Request,
  fetchApi: typeof fetch = fetch,
): ApiClient {
  const headers: Record<string, string> = {};
  const cookie = request.headers.get('cookie');
  if (cookie) headers.cookie = cookie;
  return createApiClient(apiUrl, { headers, credentials: 'omit', fetch: fetchApi });
}
