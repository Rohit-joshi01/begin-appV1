import { redirect, type MiddlewareFunction } from 'react-router';
import { createServerApi } from '~/lib/api';
import { loadWebConfig, withClientIp } from '~/lib/server/env.server';
import { lookupSession, type SessionLookup } from '~/lib/server/session.server';
import { servicesContext, sessionContext, webEnvContext } from './context';

/** Creates this request's API client and lazy session lookup; forwards refreshed cookies. */
export const servicesMiddleware: MiddlewareFunction<Response> = async (
  { request, context },
  next,
) => {
  const config = loadWebConfig(context.get(webEnvContext));
  const { apiUrl, realtimeUrl } = config;
  const fetchApi = withClientIp(config.fetchApi, request);
  let lookup: Promise<SessionLookup> | undefined;
  context.set(servicesContext, {
    api: createServerApi(apiUrl, request, fetchApi),
    apiUrl,
    fetchApi,
    realtimeUrl,
    getSession: async () => {
      lookup ??= lookupSession(request, apiUrl, fetchApi).catch(() => ({
        session: null,
        setCookies: [],
      }));
      return (await lookup).session;
    },
  });
  const response = await next();
  if (lookup) {
    const { setCookies } = await lookup;
    for (const cookie of setCookies) response.headers.append('set-cookie', cookie);
  }
  return response;
};

export function safeNext(value: string | null | undefined, fallback = '/app'): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\'))
    return fallback;
  return value;
}

/**
 * Redirects anonymous visitors to log in, remembering where they were going. `url` is the
 * page's address; on a click inside the app, `request.url` is its data file (`/app/people.data`).
 */
export const requireSession: MiddlewareFunction<Response> = async ({ url, context }) => {
  const session = await context.get(servicesContext).getSession();
  if (!session) {
    const next = safeNext(url.pathname + url.search);
    throw redirect(`/login?next=${encodeURIComponent(next)}`);
  }
  context.set(sessionContext, session);
};

/** Login and sign-up are for visitors; signed-in users go straight to the app. */
export const redirectIfSignedIn: MiddlewareFunction<Response> = async ({ request, context }) => {
  const session = await context.get(servicesContext).getSession();
  if (session) {
    throw redirect(safeNext(new URL(request.url).searchParams.get('next')));
  }
};
