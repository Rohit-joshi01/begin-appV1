/**
 * Typed API client for Begin, inferred from the server's routes through Hono RPC.
 * Only types are imported from the server, so no backend code ends up in a client bundle.
 *
 * @example
 *   const api = createApiClient('https://api.begin.dev');
 *   const res = await api.api.v1.workspaces.$get({ query: { page: '1' } });
 *   if (res.ok) { const { data } = await res.json(); }
 */
import type { AppType } from '@begin/server';
import {
  hc,
  type ClientResponse,
  type InferRequestType,
  type InferResponseType,
} from 'hono/client';

export type { AppType };

export interface ApiClientOptions {
  /** Defaults to `include` so the Better Auth session cookie is sent cross-origin. */
  credentials?: RequestCredentials;
  headers?: Record<string, string>;
  fetch?: typeof fetch;
}

export function createApiClient(baseUrl: string, options: ApiClientOptions = {}) {
  return hc<AppType>(baseUrl, {
    headers: options.headers,
    fetch: options.fetch,
    init: { credentials: options.credentials ?? 'include' },
  });
}

export type ApiClient = ReturnType<typeof createApiClient>;
export type { ClientResponse, InferRequestType, InferResponseType };
