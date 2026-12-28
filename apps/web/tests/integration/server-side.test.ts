/** Server-only code paths: the no-JavaScript auth form action and the route middleware. */
import { RouterContextProvider } from 'react-router';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { servicesContext, sessionContext, webEnvContext } from '~/app/context';
import { redirectIfSignedIn, requireSession, servicesMiddleware } from '~/app/middleware.server';
import { authAction } from '~/features/auth/auth.server';
import type { WebEnv } from '~/lib/server/env.server';
import { startBackend, type Backend } from './support/backend';

const API = 'http://api.test';
/** What the routes pass to authAction: the API origin and how to reach it. */
const viaNetwork = {
  apiUrl: API,
  fetchApi: (input: RequestInfo | URL, init?: RequestInit) => fetch(input, init),
};
let backend: Backend;

beforeAll(async () => {
  backend = await startBackend();
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => {
    const req = new Request(input, init);
    const url = new URL(req.url);
    if (url.origin !== API) return Promise.reject(new TypeError('fetch failed'));
    const headers = new Headers(req.headers);
    headers.set('origin', 'http://localhost:5173');
    return backend.harness.app.request(
      url.pathname + url.search,
      { method: req.method, headers, body: init?.body ?? null },
      backend.harness.env,
    );
  });
});

afterAll(() => {
  vi.unstubAllGlobals();
  backend.cleanup();
});

function post(fields: Record<string, string>) {
  return new Request('http://web.test/signup', {
    method: 'POST',
    body: new URLSearchParams(fields),
  });
}

function asResponse(result: unknown): Response {
  if (result instanceof Response) return result;
  const { data, init } = result as { data: unknown; init: ResponseInit | null };
  return Response.json(data, init ?? {});
}

describe('authAction (form posts before JavaScript loads)', () => {
  it('returns field errors without calling the API', async () => {
    const res = asResponse(
      await authAction(
        post({ name: '', email: 'bad', password: 'x' }),
        viaNetwork,
        'signup',
        '/app',
      ),
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      errors: { name: 'Tell us your name', email: 'Enter a valid email address' },
      values: { email: 'bad' },
    });
  });

  it('signs up, passes the session cookie on and redirects to onboarding', async () => {
    const res = asResponse(
      await authAction(
        post({ name: 'Form Person', email: 'form@campus.test', password: 'long-password' }),
        viaNetwork,
        'signup',
        '/app',
      ),
    );
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('/onboarding');
    expect(res.headers.getSetCookie().join(';')).toMatch(/better-auth/);
  });

  it('logs in to the requested page and explains a wrong password', async () => {
    const ok = asResponse(
      await authAction(
        post({ email: 'form@campus.test', password: 'long-password' }),
        viaNetwork,
        'login',
        '/app/people',
      ),
    );
    expect(ok.headers.get('location')).toBe('/app/people');
    const bad = asResponse(
      await authAction(
        post({ email: 'form@campus.test', password: 'wrong-password' }),
        viaNetwork,
        'login',
        '/app',
      ),
    );
    expect(bad.status).toBe(401);
    expect(await bad.json()).toMatchObject({ formError: 'That email and password do not match.' });
  });

  it('says so when the API cannot be reached', async () => {
    const res = asResponse(
      await authAction(
        post({ email: 'a@b.co', password: 'x' }),
        { ...viaNetwork, apiUrl: 'http://down.test' },
        'login',
        '/app',
      ),
    );
    expect(res.status).toBe(502);
    expect(await res.json()).toMatchObject({ formError: 'Could not reach Begin. Try again.' });
  });
});

describe('middleware', () => {
  async function run(
    url: string,
    cookie: string | undefined,
    guard?: typeof requireSession,
    env: WebEnv = { API_URL: API },
    headers: Record<string, string> = {},
  ) {
    const context = new RouterContextProvider();
    context.set(webEnvContext, env);
    const request = new Request(url, { headers: { ...headers, ...(cookie ? { cookie } : {}) } });
    const args = {
      request,
      url: new URL(url),
      context,
      params: {},
      unstable_pattern: '',
      pattern: '',
    } as unknown as Parameters<typeof requireSession>[0];
    let thrown: unknown = null;
    const response = await servicesMiddleware(args, async () => {
      try {
        if (guard) await guard(args, () => Promise.resolve(new Response()));
      } catch (error) {
        thrown = error;
      }
      return new Response('page');
    });
    return { context, thrown: thrown as Response | null, response: response as Response };
  }

  it('sends anonymous visitors to log in, remembering where they were going', async () => {
    const { thrown } = await run('http://web.test/app/people?x=1', undefined, requireSession);
    expect(thrown?.status).toBe(302);
    expect(thrown?.headers.get('location')).toBe('/login?next=%2Fapp%2Fpeople%3Fx%3D1');
  });

  it('puts the session in context for signed-in users and sends them past the login page', async () => {
    const { user } = await backend.user('Middle Ware');
    const ok = await run('http://web.test/app', user.cookie, requireSession);
    expect(ok.thrown).toBeNull();
    expect(ok.context.get(sessionContext).user.id).toBe(user.id);
    expect(ok.context.get(servicesContext).apiUrl).toBe(API);

    const login = await run(
      'http://web.test/login?next=//evil.test',
      user.cookie,
      redirectIfSignedIn,
    );
    expect(login.thrown?.headers.get('location')).toBe('/app');
  });

  it('lets visitors see the login page', async () => {
    const { thrown } = await run('http://web.test/login', undefined, redirectIfSignedIn);
    expect(thrown).toBeNull();
  });

  it('reaches the API through the service binding when the Worker has one', async () => {
    const { user } = await backend.user('Bound Worker');
    const seen: Request[] = [];
    const binding = {
      fetch: (request: Request) => {
        seen.push(request);
        return fetch(request);
      },
    };
    const ok = await run(
      'http://web.test/app',
      user.cookie,
      requireSession,
      { API: binding, API_URL: API },
      { 'cf-connecting-ip': '203.0.113.7' },
    );
    expect(ok.thrown).toBeNull();
    expect(ok.context.get(sessionContext).user.id).toBe(user.id);
    expect(seen.map((r) => new URL(r.url).pathname)).toEqual(['/api/auth/get-session']);
    // The API rate-limits by visitor address, so SSR calls carry the visitor's, not the Worker's.
    expect(seen[0]?.headers.get('cf-connecting-ip')).toBe('203.0.113.7');
  });

  it('keeps each request on its own bindings', async () => {
    const a = await run('http://web.test/login', undefined, undefined, {
      API_URL: 'https://a.test',
    });
    const b = await run('http://web.test/login', undefined, undefined, {
      API_URL: 'https://b.test',
    });
    expect(a.context.get(servicesContext).apiUrl).toBe('https://a.test');
    expect(b.context.get(servicesContext).apiUrl).toBe('https://b.test');
    expect(b.context.get(servicesContext).realtimeUrl).toBe('wss://b.test/api/v1/realtime');
  });
});
