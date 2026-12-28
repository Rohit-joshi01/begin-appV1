import type { ErrorHandler, NotFoundHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { ZodError } from 'zod';
import { EnvValidationError } from '../config/env';
import type { AppEnv } from '../lib/context';
import { AppError, getConstraintViolation, type ErrorCode, type ErrorDetail } from '../lib/errors';
import { formatZodIssues } from '../lib/openapi';

function body(code: ErrorCode, message: string, details?: ErrorDetail[]) {
  return { success: false as const, error: { code, message, ...(details && { details }) } };
}

/**
 * Converts every thrown error into the standard error envelope. Only AppError messages reach
 * clients; everything else is logged server-side and returned as a generic 500.
 */
export const errorHandler: ErrorHandler<AppEnv> = (err, c) => {
  if (err instanceof AppError) {
    return c.json(body(err.code, err.message, err.details), err.status);
  }
  if (err instanceof ZodError) {
    return c.json(
      body('VALIDATION_ERROR', 'Request validation failed', formatZodIssues(err.issues)),
      400,
    );
  }
  if (err instanceof HTTPException) {
    // Raised by Hono itself, e.g. malformed JSON bodies.
    if (err.status === 400) return c.json(body('VALIDATION_ERROR', err.message), 400);
    if (err.status === 401) return c.json(body('UNAUTHORIZED', 'Authentication required'), 401);
    if (err.status === 403) return c.json(body('FORBIDDEN', 'Forbidden'), 403);
    if (err.status === 404) return c.json(body('RESOURCE_NOT_FOUND', 'Not found'), 404);
    if (err.status === 415) {
      return c.json(body('VALIDATION_ERROR', 'Send the request body as application/json'), 415);
    }
  }
  const constraint = getConstraintViolation(err);
  if (constraint === 'unique') {
    return c.json(body('CONFLICT', 'The resource already exists'), 409);
  }
  if (constraint === 'foreign_key') {
    return c.json(body('CONFLICT', 'A referenced resource does not exist'), 409);
  }

  if (err instanceof EnvValidationError) {
    console.error('[config]', err.message);
  } else {
    console.error('[unhandled]', err);
  }
  return c.json(body('INTERNAL_SERVER_ERROR', 'An unexpected error occurred'), 500);
};

export const notFoundHandler: NotFoundHandler<AppEnv> = (c) =>
  c.json(body('RESOURCE_NOT_FOUND', 'Route not found'), 404);
