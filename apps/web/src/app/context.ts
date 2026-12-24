import { createContext } from 'react-router';
import type { ApiClient } from '~/lib/api';
import type { Session } from '~/lib/server/session.server';

/** Per-request services created by the root middleware. Never shared between requests. */
export interface RequestServices {
  /** API client that forwards only this request's cookie. */
  api: ApiClient;
  apiUrl: string;
  /** Looks the session up once per request, on first use. */
  getSession: () => Promise<Session | null>;
}

export const servicesContext = createContext<RequestServices>();

/** Set by `requireSession` for routes that need a signed-in user. */
export const sessionContext = createContext<Session>();
