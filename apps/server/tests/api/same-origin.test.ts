import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestHarness, TEST_ORIGIN, type TestHarness, type TestUser } from '../helpers/app';

let h: TestHarness;
let me: TestUser;
beforeAll(async () => {
  h = await createTestHarness();
  me = await h.signUp();
});
afterAll(() => {
  h.cleanup();
});

/** Sends exactly these headers, with the session cookie attached as if the browser had. */
const send = (method: string, path: string, headers: Record<string, string>, body?: string) =>
  h.app.request(
    `/api/v1${path}`,
    { method, headers: { cookie: me.cookie, ...headers }, body },
    h.env,
  );

const JSON_TYPE = { 'content-type': 'application/json' };
const FORM_TYPE = { 'content-type': 'application/x-www-form-urlencoded' };

describe('changes asked for by another website', () => {
  it.each(['https://evil.test', 'null', `${TEST_ORIGIN}.evil.test`, 'https://localhost:5173'])(
    'are refused from %s',
    async (origin) => {
      const json = await send('POST', '/workspaces', { origin, ...JSON_TYPE }, '{"name":"Evil"}');
      expect(json.status).toBe(403);
      expect(((await json.json()) as { error: { code: string } }).error.code).toBe('FORBIDDEN');
      // A plain form without a body needs no CORS preflight, so only this check stops it here.
      const form = await send('POST', '/notifications/read-all', { origin, ...FORM_TYPE });
      expect(form.status).toBe(403);
      for (const method of ['PATCH', 'PUT', 'DELETE']) {
        expect((await send(method, '/users/me', { origin })).status, method).toBe(403);
      }
      const mine = await h.json('/api/v1/workspaces', { cookie: me.cookie });
      expect(mine.body.data).toEqual([]);
    },
  );

  it('are refused when the browser only says the request is cross-site', async () => {
    const res = await send('POST', '/notifications/read-all', { 'sec-fetch-site': 'cross-site' });
    expect(res.status).toBe(403);
  });
});

describe('ordinary requests', () => {
  it('pass from the web app, from the API itself and from programs', async () => {
    for (const headers of [{ origin: TEST_ORIGIN }, { origin: 'http://localhost:8787' }, {}]) {
      const res = await send('POST', '/notifications/read-all', headers as Record<string, string>);
      expect(res.status, JSON.stringify(headers)).toBe(200);
    }
  });

  it('may read from anywhere; CORS decides who sees the answer', async () => {
    const res = await send('GET', '/users/me', { origin: 'https://evil.test' });
    expect(res.status).toBe(200);
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
  });
});

describe('a body that is not JSON', () => {
  it('is answered with 415 and what to send instead', async () => {
    const res = await send('POST', '/workspaces', { origin: TEST_ORIGIN, ...FORM_TYPE }, 'name=X');
    expect(res.status).toBe(415);
    expect(await res.json()).toEqual({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Send the request body as application/json' },
    });
  });
});
