import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { EnvValidationError } from '../../src/config/env';
import type { AppEnv } from '../../src/lib/context';
import {
  AppError,
  assertAllowed,
  conflict,
  forbidden,
  getConstraintViolation,
  notFound,
  rateLimited,
  unauthorized,
  validationError,
  withUniqueConflict,
} from '../../src/lib/errors';
import { errorHandler, notFoundHandler } from '../../src/middleware/error-handler';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('error factories', () => {
  it.each([
    [unauthorized(), 401, 'UNAUTHORIZED'],
    [forbidden(), 403, 'FORBIDDEN'],
    [notFound('Project'), 404, 'RESOURCE_NOT_FOUND'],
    [conflict('dup'), 409, 'CONFLICT'],
    [validationError('bad'), 400, 'VALIDATION_ERROR'],
    [rateLimited(), 429, 'RATE_LIMITED'],
  ])('%o has the right status and code', (error, status, code) => {
    expect(error).toBeInstanceOf(AppError);
    expect(error.status).toBe(status);
    expect(error.code).toBe(code);
  });

  it('notFound names the resource', () => {
    expect(notFound('Project').message).toBe('Project not found');
  });
});

describe('assertAllowed', () => {
  it('passes allowed decisions and maps denials to 403/409', () => {
    expect(() => {
      assertAllowed({ allowed: true });
    }).not.toThrow();
    expect(() => {
      assertAllowed({ allowed: false, reason: 'no', kind: 'forbidden' });
    }).toThrow(expect.objectContaining({ status: 403, message: 'no' }));
    expect(() => {
      assertAllowed({ allowed: false, reason: 'last', kind: 'conflict' });
    }).toThrow(expect.objectContaining({ status: 409, message: 'last' }));
  });
});

describe('getConstraintViolation', () => {
  it('detects libSQL constraint codes through wrapped causes', () => {
    const unique = new Error('Failed query', {
      cause: Object.assign(new Error('x'), { code: 'SQLITE_CONSTRAINT_UNIQUE' }),
    });
    expect(getConstraintViolation(unique)).toBe('unique');
    expect(getConstraintViolation({ code: 'SQLITE_CONSTRAINT_PRIMARYKEY' })).toBe('unique');
    expect(getConstraintViolation({ code: 'SQLITE_CONSTRAINT_FOREIGNKEY' })).toBe('foreign_key');
    expect(getConstraintViolation(new Error('FOREIGN KEY constraint failed'))).toBe('foreign_key');
    expect(getConstraintViolation(new Error('UNIQUE constraint failed: x'))).toBe('unique');
  });

  it('returns null for other errors', () => {
    expect(getConstraintViolation(new Error('timeout'))).toBeNull();
    expect(getConstraintViolation('string error')).toBeNull();
    expect(getConstraintViolation(null)).toBeNull();
  });
});

describe('withUniqueConflict', () => {
  it('maps unique violations to 409 and rethrows others', async () => {
    await expect(
      withUniqueConflict('taken', () =>
        Promise.reject(Object.assign(new Error('dup'), { code: 'SQLITE_CONSTRAINT_UNIQUE' })),
      ),
    ).rejects.toMatchObject({ status: 409, message: 'taken' });
    await expect(
      withUniqueConflict('taken', () => Promise.reject(new Error('io'))),
    ).rejects.toThrow('io');
    await expect(withUniqueConflict('taken', () => Promise.resolve(5))).resolves.toBe(5);
  });
});

describe('errorHandler', () => {
  function appThrowing(error: unknown) {
    const app = new Hono<AppEnv>();
    app.get('/boom', () => {
      throw error;
    });
    app.onError(errorHandler);
    app.notFound(notFoundHandler);
    return app;
  }
  const call = async (error: unknown) => {
    const res = await appThrowing(error).request('/boom');
    return { status: res.status, body: (await res.json()) as Record<string, unknown> };
  };

  it('returns AppError messages and details', async () => {
    const res = await call(validationError('bad input', [{ path: 'name', message: 'Required' }]));
    expect(res).toEqual({
      status: 400,
      body: {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'bad input',
          details: [{ path: 'name', message: 'Required' }],
        },
      },
    });
  });

  it('formats ZodErrors thrown outside route validation', async () => {
    const parsed = z.object({ a: z.string() }).safeParse({});
    const res = await call(parsed.error);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({ code: 'VALIDATION_ERROR', details: [{ path: 'a' }] });
  });

  it.each([
    [400, 'VALIDATION_ERROR'],
    [401, 'UNAUTHORIZED'],
    [403, 'FORBIDDEN'],
    [404, 'RESOURCE_NOT_FOUND'],
  ] as const)('maps HTTPException %i to %s', async (status, code) => {
    const res = await call(new HTTPException(status, { message: 'x' }));
    expect(res.status).toBe(status);
    expect(res.body.error).toMatchObject({ code });
  });

  it('maps constraint violations to 409 without leaking SQL', async () => {
    const unique = await call(
      new Error('Failed query: insert into "workspace" ...', {
        cause: {
          code: 'SQLITE_CONSTRAINT_UNIQUE',
          message: 'UNIQUE constraint failed: workspace.slug',
        },
      }),
    );
    expect(unique.status).toBe(409);
    expect(JSON.stringify(unique.body)).not.toMatch(/workspace\.slug|insert into/);

    const fk = await call({ code: 'SQLITE_CONSTRAINT_FOREIGNKEY' });
    expect(fk.status).toBe(409);
    expect(fk.body.error).toMatchObject({ message: 'A referenced resource does not exist' });
  });

  it('hides unexpected errors and stack traces behind a generic 500', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const res = await call(new Error('SELECT secret FROM table; at line 42'));
    expect(res).toEqual({
      status: 500,
      body: {
        success: false,
        error: { code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred' },
      },
    });
    expect(log).toHaveBeenCalled();
  });

  it('returns 500 for invalid environment configuration without exposing it', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const res = await call(new EnvValidationError(['BETTER_AUTH_SECRET: too short']));
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain('BETTER_AUTH_SECRET');
    expect(log).toHaveBeenCalledWith('[config]', expect.stringContaining('BETTER_AUTH_SECRET'));
  });

  it('uses the standard envelope for unknown routes', async () => {
    const res = await appThrowing(null).request('/missing');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      success: false,
      error: { code: 'RESOURCE_NOT_FOUND', message: 'Route not found' },
    });
  });
});
