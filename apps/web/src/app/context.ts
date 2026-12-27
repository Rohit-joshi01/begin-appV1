import { createContext } from 'react-router';
import type { ApiClient } from '~/lib/api';
import type { WebConfig, WebEnv } from '~/lib/server/env.server';
import type { Session } from '~/lib/server/session.server';

/**
 * This request's Worker bindings, set by the Worker entry (workers/app.ts). Defaults to no
 * bindings, which means the local API at http://localhost:8787.
 */
export const webEnvContext = createContext<WebEnv>({});

/** Per-request services created by the root middleware. Never shared between requests. */
export interface RequestServices {
  /** API client that forwards only this request's cookie. */
  api: ApiClient;
  apiUrl: string;
  /** Fetch to the API (service binding or network), carrying the visitor's address. */
  fetchApi: typeof fetch;
  /** WebSocket URL of the realtime endpoint, for the browser. */
  realtimeUrl: WebConfig['realtimeUrl'];
  /** Looks the session up once per request, on first use. */
  getSession: () => Promise<Session | null>;
}

export const servicesContext = createContext<RequestServices>();

/** Set by `requireSession` for routes that need a signed-in user. */
export const sessionContext = createContext<Session>();
