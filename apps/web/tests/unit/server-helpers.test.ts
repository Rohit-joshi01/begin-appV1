import { afterEach, describe, expect, it, vi } from 'vitest';
import { RouterContextProvider } from 'react-router';
import { servicesContext } from '~/app/context';
import { requireSession, safeNext } from '~/app/middleware.server';
import { loadWebConfig, passToApi, REALTIME_PATH, withClientIp } from '~/lib/server/env.server';
import { proxyToApi } from '~/lib/server/proxy.server';
import { lookupSession } from '~/lib/server/session.server';

const API = 'http://api.test';

describe('proxyToApi', () => {
  it('only forwards /api/auth and /api/v1', async () => {
    const fetchImpl = vi.fn<typeof fetch>();
    const res = await proxyToApi(new Request('http://web.test/api/admin/secret'), API, fetchImpl);
    expect(res.status).toBe(404);
    expect(fetchImpl).not.toHaveBeenCalled();
    const lookalike = await proxyToApi(new Request('http://web.test/api/v1x'), API, fetchImpl);
    expect(lookalike.status).toBe(404);
  });

  it('forwards method, safe headers, body and query; passes cookies back', async () => {
    const upstream = new Response('{"ok":true}', {
      status: 201,
      headers: { 'content-type': 'application/json', 'content-length': '11', 'x-request-id': 'r1' },
    });
    upstream.headers.append('set-cookie', 'a=1; Path=/');
    upstream.headers.append('set-cookie', 'b=2; Path=/');
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(upstream);
    const req = new Request('http://web.test/api/v1/tasks?page=2', {
      method: 'POST',
      headers: {
        cookie: 'better-auth.session=x',
        'content-type': 'application/json',
        'x-forwarded-for': '1.2.3.4',
        authorization: 'Bearer leak',
      },
      body: '{"title":"Hi"}',
    });
    const res = await proxyToApi(req, API, fetchImpl);
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(url).toEqual(new URL('http://api.test/api/v1/tasks?page=2'));
    expect(init?.method).toBe('POST');
    const sent = new Headers(init?.headers);
    expect(sent.get('cookie')).toBe('better-auth.session=x');
    expect(sent.get('x-forwarded-for')).toBeNull();
    expect(sent.get('authorization')).toBeNull();
    expect(new TextDecoder().decode(init?.body as ArrayBuffer)).toBe('{"title":"Hi"}');
    expect(res.status).toBe(201);
    expect(res.headers.get('x-request-id')).toBe('r1');
    expect(res.headers.get('content-length')).toBeNull();
    expect(res.headers.getSetCookie()).toEqual(['a=1; Path=/', 'b=2; Path=/']);
    expect(await res.json()).toEqual({ ok: true });
  });

  it('sends no body for GET and answers 502 when the API is down', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('ECONNREFUSED'));
    const res = await proxyToApi(
      new Request('http://web.test/api/auth/get-session'),
      API,
      fetchImpl,
    );
    expect(fetchImpl.mock.calls[0]?.[1]?.body).toBeUndefined();
    expect(res.status).toBe(502);
    expect(await res.json()).toMatchObject({
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR' },
    });
  });
});

describe('lookupSession', () => {
  const session = { user: { id: 'u1', name: 'Meera' }, session: { id: 's1' } };

  it('skips the API call without a Better Auth cookie', async () => {
    const fetchImpl = vi.fn<typeof fetch>();
    expect(
      await lookupSession(
        new Request('http://web.test/', { headers: { cookie: 'x=1' } }),
        API,
        fetchImpl,
      ),
    ).toEqual({ session: null, setCookies: [] });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('returns the session and refreshed cookies', async () => {
    const res = Response.json(session);
    res.headers.append('set-cookie', 'better-auth.session=new');
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(res);
    const out = await lookupSession(
      new Request('http://web.test/', { headers: { cookie: 'better-auth.session=old' } }),
      API,
      fetchImpl,
    );
    expect(out).toEqual({ session, setCookies: ['better-auth.session=new'] });
    expect(fetchImpl.mock.calls[0]?.[0]).toEqual(new URL('http://api.test/api/auth/get-session'));
  });

  it('treats errors, null and malformed bodies as signed out', async () => {
    const req = () =>
      new Request('http://web.test/', { headers: { cookie: 'better-auth.session=x' } });
    for (const res of [
      new Response('no', { status: 500 }),
      Response.json(null),
      Response.json({ user: {} }),
      new Response('<html>'),
    ]) {
      const out = await lookupSession(req(), API, vi.fn<typeof fetch>().mockResolvedValue(res));
      expect(out.session).toBeNull();
    }
  });
});

describe('safeNext', () => {
  it('only allows same-site paths', () => {
    expect(safeNext('/app/people?x=1')).toBe('/app/people?x=1');
    expect(safeNext('//evil.test')).toBe('/app');
    expect(safeNext('/\\evil.test')).toBe('/app');
    expect(safeNext('https://evil.test')).toBe('/app');
    expect(safeNext(null, '/x')).toBe('/x');
  });
});

describe('requireSession', () => {
  it('remembers the page, not the data file a click inside the app asks for', async () => {
    const context = new RouterContextProvider();
    context.set(servicesContext, {
      getSession: () => Promise.resolve(null),
    } as unknown as Parameters<typeof context.set<typeof servicesContext>>[1]);
    const thrown: unknown = await Promise.resolve(
      requireSession(
        {
          request: new Request('http://web.test/app/people.data?q=dev&_routes=x'),
          url: new URL('http://web.test/app/people?q=dev'),
          context,
        } as unknown as Parameters<typeof requireSession>[0],
        () => Promise.resolve(new Response()),
      ),
    ).catch((error: unknown) => error);
    expect(thrown).toBeInstanceOf(Response);
    expect((thrown as Response).headers.get('location')).toBe(
      `/login?next=${encodeURIComponent('/app/people?q=dev')}`,
    );
  });
});

describe('loadWebConfig', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('defaults to the local API and keeps only the origin', () => {
    const local = loadWebConfig({ API_URL: '', REALTIME_URL: '' });
    expect(local.apiUrl).toBe('http://localhost:8787');
    expect(local.realtimeUrl).toBe('ws://localhost:8787/api/v1/realtime');
    expect(loadWebConfig({}).apiUrl).toBe('http://localhost:8787');
    const remote = loadWebConfig({ API_URL: 'https://api.begin.test/path' });
    expect(remote.apiUrl).toBe('https://api.begin.test');
    expect(remote.realtimeUrl).toBe('wss://api.begin.test/api/v1/realtime');
  });

  it('uses the same realtime path as the shared protocol', async () => {
    const shared = await import('@begin/validators');
    expect(REALTIME_PATH).toBe(shared.REALTIME_PATH);
  });

  it('takes an explicit realtime URL and validates it', () => {
    const env = { API_URL: 'http://localhost:8787' };
    expect(
      loadWebConfig({ ...env, REALTIME_URL: 'wss://begin.test/api/v1/realtime' }).realtimeUrl,
    ).toBe('wss://begin.test/api/v1/realtime');
    expect(() =>
      loadWebConfig({ ...env, REALTIME_URL: 'https://begin.test/api/v1/realtime' }),
    ).toThrow(/ws or wss/);
    expect(() => loadWebConfig({ ...env, REALTIME_URL: 'nope' })).toThrow(/absolute URL/);
  });

  it('rejects invalid URLs', () => {
    expect(() => loadWebConfig({ API_URL: 'not a url' })).toThrow(/absolute URL/);
    expect(() => loadWebConfig({ API_URL: 'ftp://api.test' })).toThrow(/http or https/);
  });

  it('fetches over the network without a service binding', async () => {
    const network = vi.fn<typeof fetch>().mockResolvedValue(new Response('net'));
    vi.stubGlobal('fetch', network);
    const res = await loadWebConfig({ API_URL: API }).fetchApi(`${API}/api/v1/health`);
    expect(await res.text()).toBe('net');
    expect(network).toHaveBeenCalledOnce();
  });

  it('sends every request through the service binding when there is one', async () => {
    const network = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', network);
    const bound = vi.fn((request: Request) => Promise.resolve(new Response(request.method)));
    const { fetchApi } = loadWebConfig({ API_URL: 'https://getbegin.me', API: { fetch: bound } });
    const res = await fetchApi('https://getbegin.me/api/auth/sign-out', {
      method: 'POST',
      body: '{}',
    });
    expect(await res.text()).toBe('POST');
    expect(bound.mock.calls[0]?.[0].url).toBe('https://getbegin.me/api/auth/sign-out');
    expect(network).not.toHaveBeenCalled();
  });
});

describe('withClientIp', () => {
  it("adds the visitor's address and leaves other headers alone", async () => {
    const inner = vi.fn<typeof fetch>().mockResolvedValue(new Response());
    const visitor = new Request('https://getbegin.me/app', {
      headers: { 'cf-connecting-ip': '198.51.100.4' },
    });
    await withClientIp(inner, visitor)(`${API}/api/v1/me`, { headers: { cookie: 'a=b' } });
    const sent = inner.mock.calls[0]?.[0] as Request;
    expect(sent.headers.get('cf-connecting-ip')).toBe('198.51.100.4');
    expect(sent.headers.get('cookie')).toBe('a=b');
  });

  it('changes nothing when the request has no visitor address (local development)', () => {
    const inner = vi.fn<typeof fetch>();
    expect(withClientIp(inner, new Request('http://localhost:5173/app'))).toBe(inner);
  });
});

describe('passToApi', () => {
  const upgrade = () =>
    new Request('https://preview.test/api/v1/realtime', {
      headers: { upgrade: 'websocket', cookie: 'better-auth.session_token=t' },
    });

  it('hands /api/ requests to the API Worker unchanged when bound', async () => {
    const bound = vi.fn((request: Request) =>
      Promise.resolve(new Response(request.headers.get('upgrade'))),
    );
    const request = upgrade();
    const res = await passToApi(request, { API: { fetch: bound } });
    expect(bound).toHaveBeenCalledWith(request);
    expect(await res?.text()).toBe('websocket');
  });

  it('leaves pages, and every request without a binding, to the app', () => {
    const bound = vi.fn<(request: Request) => Promise<Response>>();
    expect(
      passToApi(new Request('https://preview.test/app/api-docs'), { API: { fetch: bound } }),
    ).toBeNull();
    expect(
      passToApi(new Request('https://preview.test/apix'), { API: { fetch: bound } }),
    ).toBeNull();
    expect(passToApi(upgrade(), {})).toBeNull();
    expect(bound).not.toHaveBeenCalled();
  });
});
