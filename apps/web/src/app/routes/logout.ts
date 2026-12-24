import { redirect } from 'react-router';
import { getWebConfig } from '~/lib/server/env.server';
import type { Route } from './+types/logout';

/** POST /logout: revokes the session through Better Auth and clears the cookie. */
export async function action({ request }: Route.ActionArgs) {
  const { apiUrl } = getWebConfig();
  const headers = new Headers({
    'content-type': 'application/json',
    origin: new URL(request.url).origin,
  });
  const cookie = request.headers.get('cookie');
  if (cookie) headers.set('cookie', cookie);
  const res = await fetch(new URL('/api/auth/sign-out', apiUrl), {
    method: 'POST',
    headers,
    body: '{}',
  }).catch(() => null);
  const out = new Headers();
  for (const c of res?.headers.getSetCookie() ?? []) out.append('set-cookie', c);
  return redirect('/', { headers: out });
}

export function loader() {
  return redirect('/');
}
