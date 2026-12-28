import {
  createInvitationSchema,
  createMilestoneSchema,
  createWorkspaceSchema,
  paginationQuerySchema,
} from '@begin/validators';
import type { z } from 'zod';
import { describe, expect, it } from 'vitest';
import { formatZodIssues } from '../../src/lib/openapi';
import { validationMessage } from '../../src/lib/validation-messages';

function messages(schema: z.ZodType, input: unknown) {
  const result = schema.safeParse(input);
  if (result.success) throw new Error('expected a validation error');
  return formatZodIssues(result.error.issues);
}

describe('validation messages', () => {
  it('say what to do instead of naming types and limits in code', () => {
    expect(messages(createWorkspaceSchema, {})).toEqual([
      { path: 'name', message: 'This is required' },
    ]);
    expect(messages(createWorkspaceSchema, { name: 42 })).toEqual([
      { path: 'name', message: "This isn't valid" },
    ]);
    expect(messages(createWorkspaceSchema, { name: '  ' })[0]?.message).toBe('This is required');
    expect(messages(createWorkspaceSchema, { name: 'x'.repeat(5000) })[0]?.message).toMatch(
      /^Use at most \d+ characters$/,
    );
    expect(messages(paginationQuerySchema, { pageSize: '100000' })[0]?.message).toMatch(
      /^Must be at most \d+$/,
    );
    expect(messages(createInvitationSchema, { email: 'nope' })[0]?.message).toMatch(/email/i);
    expect(messages(createMilestoneSchema, { title: 'A', dueDate: 'soon' })[0]?.message).toBe(
      "This isn't valid",
    );
  });

  it('never repeat the accepted values, patterns or type names', () => {
    expect(validationMessage({ code: 'invalid_value' })).toBe('Choose one of the options');
    expect(validationMessage({ code: 'invalid_format', format: 'regex' })).toBe("This isn't valid");
    expect(validationMessage({ code: 'too_small', origin: 'array', minimum: 2 })).toBe(
      'Choose at least 2',
    );
    expect(
      validationMessage({ code: 'too_small', origin: 'number', minimum: 0, inclusive: false }),
    ).toBe('Must be more than 0');
    expect(validationMessage({ code: 'too_small', origin: 'string', minimum: 8 })).toBe(
      'Use at least 8 characters',
    );
  });
});
