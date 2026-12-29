/** Every TanStack Query key in one place, so invalidation stays consistent. */
export const qk = {
  me: ['me'] as const,
  myProfile: ['profile', 'me'] as const,
  people: (q = '') => ['people', { q }] as const,
  person: (userId: string) => ['person', userId] as const,
  ventures: ['ventures'] as const,
  /** Prefix of every Explore query. */
  publicVenturesAll: ['public-ventures'] as const,
  publicVentures: (q = '') => ['public-ventures', 'list', { q }] as const,
  publicVenture: (id: string) => ['public-ventures', 'one', id] as const,
  /** Under the same prefix, so publishing or unpublishing a venture refreshes the timeline too. */
  ventureFeed: ['public-ventures', 'feed'] as const,
  /** Words to suggest while typing a search. */
  searchTerms: ['search-terms'] as const,
  notifications: ['notifications'] as const,
  /** Posts saved to your account (Settings, Saved). */
  saved: ['saved'] as const,
  /** Posts you liked (the hearts on Today). */
  likes: ['likes'] as const,
  sentInvitations: ['invitations', 'sent'] as const,
  /** Venture teams that asked you to join. */
  receivedInvitations: ['invitations', 'received'] as const,
  threads: ['threads'] as const,
  comments: (taskId: string) => ['comments', taskId] as const,
  /** Accepted conversations (Direct). Its prefix also covers message requests below. */
  conversations: ['conversations'] as const,
  conversationRequests: ['conversations', 'requests'] as const,
  conversation: (id: string) => ['conversation', id] as const,
  /** The chat with one person, looked up before anything is written. */
  directWith: (userId: string) => ['direct-with', userId] as const,
  messages: (conversationId: string) => ['messages', conversationId] as const,
  myLocation: ['location', 'me'] as const,
  discoveryPreferences: ['discovery', 'preferences'] as const,
  discover: (params: Record<string, string>) => ['discover', params] as const,
  discoverAll: ['discover'] as const,
  connections: (status: string, direction: string) => ['connections', status, direction] as const,
  connectionsAll: ['connections'] as const,
  blocks: ['blocks'] as const,
  places: (params: Record<string, string>) => ['places', params] as const,
  campuses: (params: Record<string, string>) => ['campuses', params] as const,
};
