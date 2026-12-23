import {
  createInvitationSchema,
  createProfileSchema,
  createTaskSchema,
  createWorkspaceSchema,
  listTasksQuerySchema,
  parseCsv,
  updateNotificationPreferencesSchema,
  updateProjectSchema,
  updateUserSchema,
} from '@begin/validators';
import { describe, expect, it } from 'vitest';

describe('validators', () => {
  it('workspace slugs must be lowercase and hyphenated', () => {
    expect(createWorkspaceSchema.safeParse({ name: 'A', slug: 'good-slug-1' }).success).toBe(true);
    for (const slug of ['Bad', 'no--double', '-lead', 'tr-', 'ab', 'has space']) {
      expect(createWorkspaceSchema.safeParse({ name: 'A', slug }).success, slug).toBe(false);
    }
  });

  it('trims names and rejects blank ones', () => {
    expect(createWorkspaceSchema.parse({ name: '  Acme  ' }).name).toBe('Acme');
    expect(createWorkspaceSchema.safeParse({ name: '   ' }).success).toBe(false);
  });

  it('normalises invitation emails and defaults the role', () => {
    expect(createInvitationSchema.parse({ email: ' Ada@Example.COM ' })).toEqual({
      email: 'ada@example.com',
      role: 'member',
    });
    expect(createInvitationSchema.safeParse({ email: 'x@y.z', role: 'owner' }).success).toBe(false);
  });

  it('PATCH schemas require at least one field', () => {
    expect(updateProjectSchema.safeParse({}).success).toBe(false);
    expect(updateProjectSchema.safeParse({ description: null }).success).toBe(true);
    expect(updateUserSchema.safeParse({}).success).toBe(false);
  });

  it('tasks: dates must be ISO with offset; at most 20 unique-able assignees', () => {
    expect(createTaskSchema.safeParse({ title: 'x', dueDate: '2027-01-01' }).success).toBe(false);
    expect(
      createTaskSchema.safeParse({ title: 'x', dueDate: '2027-01-01T10:00:00+02:00' }).success,
    ).toBe(true);
    const ids = Array.from({ length: 21 }, () => crypto.randomUUID());
    expect(createTaskSchema.safeParse({ title: 'x', assigneeIds: ids }).success).toBe(false);
  });

  it('coerces and bounds query parameters', () => {
    expect(listTasksQuerySchema.parse({ page: '2', pageSize: '5' })).toMatchObject({
      page: 2,
      pageSize: 5,
      sort: 'createdAt',
      order: 'desc',
    });
    expect(listTasksQuerySchema.safeParse({ page: '0' }).success).toBe(false);
    expect(listTasksQuerySchema.safeParse({ pageSize: '101' }).success).toBe(false);
  });

  it('profiles: lower-cases usernames and blocks reserved ones', () => {
    expect(createProfileSchema.parse({ username: 'Ada_L' }).username).toBe('ada_l');
    expect(createProfileSchema.safeParse({ username: 'Admin' }).success).toBe(false);
  });

  it('notification preferences reject duplicates and empty changes', () => {
    expect(
      updateNotificationPreferencesSchema.safeParse({
        preferences: [{ type: 'task_assigned', email: true }],
      }).success,
    ).toBe(true);
    expect(
      updateNotificationPreferencesSchema.safeParse({ preferences: [{ type: 'task_assigned' }] })
        .success,
    ).toBe(false);
  });

  it('parseCsv trims, lower-cases and de-duplicates', () => {
    expect(parseCsv(' React, design,REACT ,')).toEqual(['react', 'design']);
    expect(parseCsv(undefined)).toEqual([]);
  });
});
