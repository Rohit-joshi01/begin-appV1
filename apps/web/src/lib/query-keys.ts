/** Every TanStack Query key in one place, so invalidation stays consistent. */
export const qk = {
  me: ['me'] as const,
  myProfile: ['profile', 'me'] as const,
  people: (q = '') => ['people', { q }] as const,
  person: (userId: string) => ['person', userId] as const,
  ventures: ['ventures'] as const,
  notifications: ['notifications'] as const,
  sentInvitations: ['invitations', 'sent'] as const,
  threads: ['threads'] as const,
  comments: (taskId: string) => ['comments', taskId] as const,
};
