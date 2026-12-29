import { redirect, type MiddlewareFunction } from 'react-router';
import { createServerApi } from '~/lib/api';
import { ApiError } from '~/lib/api-error';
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

/** `path`, still remembering the page someone wanted to see before they had to log in. */
export function withNext(path: string, url: URL): string {
  const next = safeNext(url.searchParams.get('next'), '');
  if (!next) return path;
  return `${path}${path.includes('?') ? '&' : '?'}next=${encodeURIComponent(next)}`;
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

/**
 * For a page's first API call: `.catch(verifyEmailFirst(url))` sends people whose email address
 * isn't confirmed yet to enter their code, and back to this page afterwards.
 */
export const verifyEmailFirst =
  (url: URL) =>
  (error: unknown): never => {
    if (error instanceof ApiError && error.isUnverified) {
      throw redirect(`/verify?next=${encodeURIComponent(safeNext(url.pathname + url.search))}`);
    }
    throw error;
  };

/** Login and sign-up are for visitors; signed-in users go straight to the app. */
export const redirectIfSignedIn: MiddlewareFunction<Response> = async ({ request, context }) => {
  const session = await context.get(servicesContext).getSession();
  if (session) {
    throw redirect(safeNext(new URL(request.url).searchParams.get('next')));
  }
};
