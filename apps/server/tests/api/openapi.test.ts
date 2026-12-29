import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestHarness, type TestHarness } from '../helpers/app';

let h: TestHarness;
beforeAll(async () => {
  h = await createTestHarness();
});
afterAll(() => {
  h.cleanup();
});

describe('OpenAPI document', () => {
  it('is public and documents every implemented module', async () => {
    const { status, body } = await h.json('/api/v1/openapi.json');
    expect(status).toBe(200);
    expect(body.openapi).toBe('3.1.0');

    const paths = Object.keys(body.paths as Record<string, unknown>);
    for (const path of [
      '/api/v1/health',
      '/api/v1/users/me',
      '/api/v1/users/me/email-verification',
      '/api/v1/users/me/email-verification/confirm',
      '/api/v1/password-reset',
      '/api/v1/password-reset/confirm',
      '/api/v1/profiles/me',
      '/api/v1/people',
      '/api/v1/search/terms',
      '/api/v1/workspaces',
      '/api/v1/workspaces/{workspaceId}/members/{userId}',
      '/api/v1/invitations',
      '/api/v1/invitations/{invitationId}/accept',
      '/api/v1/invitations/{invitationId}/decline',
      '/api/v1/workspaces/{workspaceId}/projects',
      '/api/v1/projects/{projectId}/tasks',
      '/api/v1/tasks/{taskId}/comments',
      '/api/v1/milestones/{milestoneId}/tasks',
      '/api/v1/notifications/preferences',
      '/api/v1/ventures',
      '/api/v1/ventures/feed',
      '/api/v1/conversations/{conversationId}/accept',
      '/api/v1/conversations/{conversationId}/decline',
      '/api/v1/saved',
      '/api/v1/saved/{kind}/{targetId}',
      '/api/v1/likes',
      '/api/v1/likes/{kind}/{targetId}',
      '/api/v1/ventures/{projectId}',
    ]) {
      expect(paths, path).toContain(path);
    }
    expect(paths.length).toBeGreaterThanOrEqual(40);
  });

  it('includes request and response schemas', async () => {
    const { body } = await h.json('/api/v1/openapi.json');
    const schemas = Object.keys(body.components.schemas as Record<string, unknown>);
    expect(schemas).toEqual(
      expect.arrayContaining(['Workspace', 'Project', 'Task', 'ErrorResponse', 'CreateTaskBody']),
    );
    const createTask = body.paths['/api/v1/projects/{projectId}/tasks'].post;
    expect(Object.keys(createTask.responses as Record<string, unknown>)).toEqual(
      expect.arrayContaining(['201', '400', '401', '403', '404']),
    );
  });
});
