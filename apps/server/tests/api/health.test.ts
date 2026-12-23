import type { Database } from '@begin/db';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app';
import { createTestHarness, testEnv, type TestHarness } from '../helpers/app';

let h: TestHarness;
beforeAll(async () => {
  h = await createTestHarness();
});
afterAll(() => {
  h.cleanup();
});

describe('GET /api/v1/health', () => {
  it('is public and reports database connectivity', async () => {
    const { status, body } = await h.json('/api/v1/health');
    expect(status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.meta).toBeNull();
    expect(body.data).toMatchObject({ status: 'ok', database: 'ok' });
    expect(Number.isNaN(Date.parse(body.data.timestamp))).toBe(false);
  });

  it('sets security headers and a request id', async () => {
    const res = await h.request('/api/v1/health');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('x-request-id')).toBeTruthy();
  });
});

describe('health when the database is unreachable', () => {
  it('returns 503 with a degraded status', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const brokenDb = { run: () => Promise.reject(new Error('ECONNREFUSED')) };
    const app = createApp({ createDatabase: () => brokenDb as unknown as Database });
    const res = await app.request('/api/v1/health', {}, testEnv);
    expect(res.status).toBe(503);
    const body = (await res.json()) as { data: { status: string; database: string } };
    expect(body.data).toMatchObject({ status: 'degraded', database: 'unavailable' });
    expect(JSON.stringify(body)).not.toContain('ECONNREFUSED');
    log.mockRestore();
  });
});

describe('invalid environment', () => {
  it('fails closed with a generic 500 when required secrets are missing', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const app = createApp();
    const res = await app.request('/api/v1/health', {}, { ...testEnv, BETTER_AUTH_SECRET: '' });
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred' },
    });
    log.mockRestore();
  });
});

describe('CORS', () => {
  it('allows configured origins with credentials and ignores others', async () => {
    const allowed = await h.request('/api/v1/health', {
      method: 'OPTIONS',
      headers: { origin: 'http://localhost:5173', 'access-control-request-method': 'GET' },
    });
    expect(allowed.headers.get('access-control-allow-origin')).toBe('http://localhost:5173');
    expect(allowed.headers.get('access-control-allow-credentials')).toBe('true');

    const denied = await h.request('/api/v1/health', {
      method: 'OPTIONS',
      headers: { origin: 'https://evil.example', 'access-control-request-method': 'GET' },
    });
    expect(denied.headers.get('access-control-allow-origin')).toBeNull();
  });
});

describe('unknown routes', () => {
  it('returns the standard 404 error envelope', async () => {
    const { status, body } = await h.json('/does-not-exist');
    expect(status).toBe(404);
    expect(body).toEqual({
      success: false,
      error: { code: 'RESOURCE_NOT_FOUND', message: 'Route not found' },
    });
  });
});
