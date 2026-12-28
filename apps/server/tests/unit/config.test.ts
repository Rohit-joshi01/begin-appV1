import { describe, expect, it } from 'vitest';
import { EnvValidationError, loadConfig, parseCorsOrigins, type Env } from '../../src/config/env';

const valid: Env = {
  TURSO_DATABASE_URL: 'libsql://db.turso.io',
  TURSO_AUTH_TOKEN: 'token',
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  BETTER_AUTH_URL: 'https://api.begin.dev/',
  CORS_ORIGINS: 'https://app.begin.dev/, http://localhost:5173',
};

describe('loadConfig', () => {
  it('parses valid bindings', () => {
    const config = loadConfig(valid);
    expect(config).toEqual({
      database: { url: 'libsql://db.turso.io', authToken: 'token' },
      auth: {
        secret: 'x'.repeat(32),
        baseURL: 'https://api.begin.dev',
        google: undefined,
        github: undefined,
      },
      corsOrigins: ['https://app.begin.dev', 'http://localhost:5173'],
    });
  });

  it('enables an OAuth provider only when both id and secret are set', () => {
    expect(loadConfig({ ...valid, GOOGLE_CLIENT_ID: 'id' }).auth.google).toBeUndefined();
    expect(
      loadConfig({ ...valid, GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: '' }).auth.google,
    ).toBeUndefined();
    expect(
      loadConfig({ ...valid, GITHUB_CLIENT_ID: 'id', GITHUB_CLIENT_SECRET: 's' }).auth.github,
    ).toEqual({ clientId: 'id', clientSecret: 's' });
  });

  it('sends email only with a Resend key, from the test sender unless told otherwise', () => {
    expect(
      loadConfig({ ...valid, RESEND_API_KEY: '', EMAIL_FROM: 'a@b.co' }).email,
    ).toBeUndefined();
    expect(loadConfig({ ...valid, RESEND_API_KEY: 'k', EMAIL_FROM: '' }).email).toEqual({
      apiKey: 'k',
      from: 'Begin <onboarding@resend.dev>',
    });
    const from = 'Begin <noreply@getbegin.me>';
    expect(loadConfig({ ...valid, RESEND_API_KEY: 'k', EMAIL_FROM: from }).email?.from).toBe(from);
  });

  it('treats an empty auth token as absent', () => {
    expect(loadConfig({ ...valid, TURSO_AUTH_TOKEN: '' }).database.authToken).toBeUndefined();
  });

  it('rejects a missing or short secret, bad URLs and missing database URL', () => {
    const cases: Env[] = [
      { ...valid, BETTER_AUTH_SECRET: 'short' },
      { ...valid, BETTER_AUTH_SECRET: undefined },
      { ...valid, BETTER_AUTH_URL: 'not a url' },
      { ...valid, TURSO_DATABASE_URL: undefined },
      { ...valid, TURSO_DATABASE_URL: 'file:local.db' },
    ];
    for (const env of cases) {
      expect(() => loadConfig(env)).toThrow(EnvValidationError);
    }
  });

  it('lists every invalid field in the error', () => {
    try {
      loadConfig({});
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(EnvValidationError);
      const issues = (error as EnvValidationError).issues.join('\n');
      expect(issues).toContain('TURSO_DATABASE_URL');
      expect(issues).toContain('BETTER_AUTH_SECRET');
      expect(issues).toContain('BETTER_AUTH_URL');
    }
  });
});

describe('parseCorsOrigins', () => {
  it('splits, trims, strips trailing slashes and drops empties', () => {
    expect(parseCorsOrigins(' https://a.com/ ,, http://b.com ')).toEqual([
      'https://a.com',
      'http://b.com',
    ]);
    expect(parseCorsOrigins('')).toEqual([]);
  });
});
