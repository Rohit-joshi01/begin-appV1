import type { AuthSession } from '@begin/auth';

export type Session = AuthSession;
export type SessionUser = AuthSession['user'];

export interface SessionLookup {
  session: Session | null;
  /** Refreshed session cookies Better Auth asked us to pass on to the browser. */
  setCookies: string[];
}

/** Asks the API who the cookie belongs to. Returns null for anonymous or expired sessions. */
export async function lookupSession(
  request: Request,
  apiUrl: string,
  fetchImpl: typeof fetch = fetch,
): Promise<SessionLookup> {
  const cookie = request.headers.get('cookie');
  if (!cookie?.includes('better-auth')) return { session: null, setCookies: [] };
  const res = await fetchImpl(new URL('/api/auth/get-session', apiUrl), {
    headers: { cookie, accept: 'application/json' },
  });
  if (!res.ok) return { session: null, setCookies: [] };
  const body: unknown = await res.json().catch(() => null);
  const session = isSession(body) ? body : null;
  return { session, setCookies: res.headers.getSetCookie() };
}

function isSession(value: unknown): value is Session {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as { user?: { id?: unknown }; session?: unknown };
  return typeof v.user?.id === 'string' && typeof v.session === 'object' && v.session !== null;
}
